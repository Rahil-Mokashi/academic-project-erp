const { eq, and, ne, inArray } = require('drizzle-orm');
const { getDB } = require('../config/db');
const { projects, users } = require('../db/schema');
const { visibleTo } = require('../policies/project.policy');
const { buildIndex, findSimilar } = require('../services/similarity');
const logger = require('../utils/logger');

const columns = {
    id: projects.id,
    uniqueProjectId: projects.uniqueProjectId,
    title: projects.title,
    description: projects.description,
    status: projects.status,
    studentId: projects.studentId,
    forkedFromId: projects.forkedFromId,
};
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

/**
 * GET /api/projects/similar?title=&description=
 * For a student typing a new idea. It only informs: nothing is blocked. Work
 * the student may not open is reported as "a private project", without its title.
 */
const getSimilarProjects = async (req, res) => {
    try {
        const db = getDB();
        const idea = { title: text(req.query.title, 255), description: text(req.query.description, 1000) };
        if (idea.title.trim().length < 3) return res.status(200).json({ matches: [], privateMatches: 0 });

        const others = await db.select(columns).from(projects).where(ne(projects.studentId, req.user.id));
        const found = findSimilar(buildIndex(others), idea, { limit: 10 });
        if (found.length === 0) return res.status(200).json({ matches: [], privateMatches: 0 });

        const visible = await db.select({ id: projects.id }).from(projects)
            .where(and(inArray(projects.id, found.map((m) => m.id)), visibleTo(req.user)));
        const canSee = new Set(visible.map((p) => p.id));
        const byId = new Map(others.map((p) => [p.id, p]));
        res.status(200).json({
            matches: found.filter((m) => canSee.has(m.id)).slice(0, 3).map((m) => {
                const { uniqueProjectId, title, status } = byId.get(m.id);
                return { id: m.id, uniqueProjectId, title, sharedTerms: m.sharedTerms, canFork: ['approved', 'archived'].includes(status) };
            }),
            privateMatches: found.filter((m) => !canSee.has(m.id)).length,
        });
    } catch (error) {
        logger.error('SIMILAR', 'Topic check failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/projects/overlaps?branch=
 * For the review queue: waiting projects and the earlier ones they resemble.
 * A fork is left out, because its link to the original is already known.
 */
const getOverlaps = async (req, res) => {
    try {
        const db = getDB();
        const all = await db.select({ ...columns, studentName: users.username, branch: users.branch })
            .from(projects).innerJoin(users, eq(projects.studentId, users.id));
        const index = buildIndex(all);
        const byId = new Map(all.map((p) => [p.id, p]));
        const waiting = all.filter((p) => ['pending', 'under_review'].includes(p.status)
            && (!req.query.branch || p.branch === req.query.branch));

        const overlaps = waiting.map((project) => ({
            projectId: project.id,
            matches: findSimilar(index, project, { limit: 6 })
                .map((m) => ({ ...m, other: byId.get(m.id) }))
                .filter(({ other }) => other.id !== project.id && other.studentId !== project.studentId
                    && other.id !== project.forkedFromId && other.forkedFromId !== project.id)
                .slice(0, 3)
                .map(({ other, sharedTerms }) => ({
                    id: other.id, uniqueProjectId: other.uniqueProjectId, title: other.title, studentName: other.studentName, sharedTerms,
                })),
        })).filter((overlap) => overlap.matches.length > 0);
        res.status(200).json({ overlaps });
    } catch (error) {
        logger.error('SIMILAR', 'Overlap check failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

module.exports = { getSimilarProjects, getOverlaps };
