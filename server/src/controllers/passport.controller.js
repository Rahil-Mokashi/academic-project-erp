const crypto = require('crypto');
const { eq, and, desc, inArray, isNull } = require('drizzle-orm');
const { getDB } = require('../config/db');
const { users, projects, projectPhases, projectMembers, feedback, passportShares } = require('../db/schema');
const { belongsTo, canViewStudentRecords } = require('../policies/project.policy');
const { buildPassport } = require('../services/skillPassport');
const logger = require('../utils/logger');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const groupBy = (rows, key) => rows.reduce((map, row) => {
    if (!map.has(row[key])) map.set(row[key], []);
    map.get(row[key]).push(row);
    return map;
}, new Map());

/**
 * Everything a passport shows. Only named columns are selected, so an email,
 * PRN or phone number cannot reach the answer by accident.
 */
async function loadPassport(db, userId, { publicOnly }) {
    const [student] = await db.select({
        username: users.username, branch: users.branch, year: users.year, skills: users.skills,
    }).from(users).where(and(eq(users.id, userId), eq(users.role, 'student'), eq(users.status, 'active'))).limit(1);
    if (!student) return null;

    const rows = await db.select({
        id: projects.id,
        title: projects.title,
        description: projects.description,
        domainTags: projects.domainTags,
        status: projects.status,
        visibility: projects.visibility,
    }).from(projects)
        .where(and(belongsTo(userId), publicOnly ? eq(projects.visibility, 'public') : undefined))
        .orderBy(desc(projects.createdAt));

    const ids = rows.map((p) => p.id);
    const none = Promise.resolve([]);
    const [phases, members, reviews] = await Promise.all([
        ids.length ? db.select({
            projectId: projectPhases.projectId, phaseNumber: projectPhases.phaseNumber,
            phaseName: projectPhases.phaseName, completed: projectPhases.completed,
        }).from(projectPhases).where(inArray(projectPhases.projectId, ids)).orderBy(projectPhases.phaseNumber) : none,
        ids.length ? db.select({ projectId: projectMembers.projectId }).from(projectMembers)
            .where(and(inArray(projectMembers.projectId, ids), eq(projectMembers.status, 'accepted'))) : none,
        ids.length ? db.select({
            projectId: feedback.projectId, rubricScores: feedback.rubricScores,
            createdAt: feedback.createdAt, reviewerRole: users.role,
        }).from(feedback).innerJoin(users, eq(feedback.reviewerId, users.id))
            .where(inArray(feedback.projectId, ids)).orderBy(desc(feedback.createdAt)) : none,
    ]);
    const phasesOf = groupBy(phases, 'projectId');
    const membersOf = groupBy(members, 'projectId');
    const reviewsOf = groupBy(reviews, 'projectId');
    const full = rows.map((p) => ({
        ...p,
        phases: (phasesOf.get(p.id) || []).map(({ projectId, ...phase }) => phase),
        teamSize: (membersOf.get(p.id) || []).length || 1,
        reviews: reviewsOf.get(p.id) || [],
    }));

    return {
        student: { name: student.username, branch: student.branch, year: student.year },
        skills: buildPassport({ claimedSkills: student.skills || [], projects: full }),
        projects: full.map(({ reviews: list, visibility, ...p }) => ({
            ...p, reviewCount: list.length, ...(publicOnly ? {} : { visibility }),
        })),
    };
}

/**
 * GET /api/passport/:userId
 * The student, teachers and admins see all work; anyone else signed in sees public work.
 */
const getPassport = async (req, res) => {
    try {
        const userId = Number(req.params.userId);
        const passport = await loadPassport(getDB(), userId, { publicOnly: !canViewStudentRecords(req.user, userId) });
        if (!passport) return res.status(404).json({ message: 'Student not found.' });
        res.status(200).json({ passport });
    } catch (error) {
        logger.error('PASSPORT', 'Load passport failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

const activeShare = (userId) => and(eq(passportShares.userId, userId), isNull(passportShares.revokedAt));

/** GET /api/passport/share: is a link active, and since when? The link itself is not stored. */
const getShare = async (req, res) => {
    try {
        const [share] = await getDB().select({ createdAt: passportShares.createdAt })
            .from(passportShares).where(activeShare(req.user.id)).limit(1);
        res.status(200).json({ share: share || null });
    } catch (error) {
        logger.error('PASSPORT', 'Load share failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/** POST /api/passport/share: a new link. The previous one, if any, stops working. */
const createShare = async (req, res) => {
    try {
        const db = getDB();
        const token = crypto.randomBytes(24).toString('base64url');
        await db.update(passportShares).set({ revokedAt: new Date() }).where(activeShare(req.user.id));
        const [share] = await db.insert(passportShares)
            .values({ userId: req.user.id, tokenHash: hashToken(token) })
            .returning({ createdAt: passportShares.createdAt });
        res.status(201).json({ message: 'Share link created.', token, share });
    } catch (error) {
        logger.error('PASSPORT', 'Create share failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/** DELETE /api/passport/share */
const revokeShare = async (req, res) => {
    try {
        await getDB().update(passportShares).set({ revokedAt: new Date() }).where(activeShare(req.user.id));
        res.status(200).json({ message: 'The link no longer works.' });
    } catch (error) {
        logger.error('PASSPORT', 'Revoke share failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/** GET /api/public/passport/:token: no login. Public work only. */
const getSharedPassport = async (req, res) => {
    try {
        const db = getDB();
        res.set({ 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' });
        const [share] = await db.select({ userId: passportShares.userId }).from(passportShares)
            .where(and(eq(passportShares.tokenHash, hashToken(req.params.token)), isNull(passportShares.revokedAt))).limit(1);
        const passport = share && await loadPassport(db, share.userId, { publicOnly: true });
        if (!passport) return res.status(404).json({ message: 'This link is not valid any more.' });
        // The next steps are advice for the student, not for the reader.
        passport.skills = passport.skills.map(({ nextStep, ...skill }) => skill);
        res.status(200).json({ passport });
    } catch (error) {
        logger.error('PASSPORT', 'Load shared passport failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

module.exports = { getPassport, getShare, createShare, revokeShare, getSharedPassport };
