const { eq, and, desc } = require('drizzle-orm');
const { getDB } = require('../config/db');
const { announcements, users } = require('../db/schema');
const { isStaff } = require('../policies/project.policy');
const { notifyUsers } = require('../utils/notify');
const logger = require('../utils/logger');

/**
 * GET /api/announcements
 * Students get their own branch. Teachers and admins may pass ?branch=.
 */
const getAnnouncements = async (req, res) => {
    try {
        const db = getDB();
        let { branch } = req.query;
        if (!isStaff(req.user)) {
            const [me] = await db.select({ branch: users.branch }).from(users).where(eq(users.id, req.user.id)).limit(1);
            branch = me?.branch;
            if (!branch) return res.status(200).json({ announcements: [] });
        }
        const list = await db.select({
            id: announcements.id,
            title: announcements.title,
            content: announcements.content,
            branch: announcements.branch,
            authorName: users.username,
            createdAt: announcements.createdAt,
        })
            .from(announcements)
            .leftJoin(users, eq(announcements.authorId, users.id))
            .where(branch ? eq(announcements.branch, branch) : undefined)
            .orderBy(desc(announcements.createdAt), desc(announcements.id))
            .limit(50);
        res.status(200).json({ announcements: list });
    } catch (error) {
        logger.error('ANNOUNCE', 'List announcements failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * POST /api/announcements
 * Body: { title, content, branch }. Every student of the branch is notified.
 */
const createAnnouncement = async (req, res) => {
    try {
        const db = getDB();
        const { title, content, branch } = req.body;
        const [announcement] = await db.insert(announcements)
            .values({ title, content, branch, authorId: req.user.id }).returning();
        const students = await db.select({ id: users.id }).from(users)
            .where(and(eq(users.role, 'student'), eq(users.branch, branch), eq(users.status, 'active')));
        await notifyUsers(db, students.map((s) => s.id), 'Announcement', `${title}: ${content}`);

        logger.success('ANNOUNCE', `Announcement id=${announcement.id} for ${branch}`, `students=${students.length}`);
        res.status(201).json({ message: `Announcement posted to ${students.length} student(s).`, announcement });
    } catch (error) {
        logger.error('ANNOUNCE', 'Create announcement failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

module.exports = { getAnnouncements, createAnnouncement };
