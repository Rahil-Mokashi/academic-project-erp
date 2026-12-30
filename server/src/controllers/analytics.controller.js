const { eq, and, count, inArray } = require('drizzle-orm');
const { getDB } = require('../config/db');
const { users, projects, projectPhases, projectFiles, feedback } = require('../db/schema');
const logger = require('../utils/logger');
const { isStaff, belongsTo, visibleTo, canViewStudentRecords } = require('../policies/project.policy');

/**
 * GET /api/analytics/skills/:userId
 */
const getSkillRadar = async (req, res) => {
    try {
        const db = getDB();
        const userId = parseInt(req.params.userId);

        if (!canViewStudentRecords(req.user, userId)) {
            return res.status(403).json({ message: 'You can only see your own analytics.' });
        }

        const studentProjects = await db.select()
            .from(projects)
            .where(belongsTo(userId));

        const skillMap = {};
        for (const project of studentProjects) {
            if (Array.isArray(project.domainTags)) {
                for (const tag of project.domainTags) {
                    skillMap[tag] = (skillMap[tag] || 0) + 1;
                }
            }
            skillMap['Project Completion'] = (skillMap['Project Completion'] || 0) + project.stars;
        }

        // Get feedback
        for (const project of studentProjects) {
            const fb = await db.select().from(feedback).where(eq(feedback.projectId, project.id));
            for (const f of fb) {
                skillMap['Reviews Received'] = (skillMap['Reviews Received'] || 0) + 1;
                if (f.rubricScores && typeof f.rubricScores === 'object') {
                    for (const [key, value] of Object.entries(f.rubricScores)) {
                        skillMap[key] = (skillMap[key] || 0) + value;
                    }
                }
            }
        }

        const maxVal = Math.max(...Object.values(skillMap), 1);
        const radarData = Object.entries(skillMap).map(([skill, value]) => ({
            skill,
            value: Math.round((value / maxVal) * 100),
            rawValue: value,
        }));

        res.status(200).json({
            skills: radarData,
            totalProjects: studentProjects.length,
        });
    } catch (error) {
        logger.error('ANALYTICS', `Skill radar failed for user id=${req.params.userId}`, error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/analytics/department/:branch
 */
const getDepartmentStats = async (req, res) => {
    try {
        const db = getDB();
        const { branch } = req.params;

        // Total students in branch
        const [studentCount] = await db.select({ total: count() })
            .from(users)
            .where(and(eq(users.role, 'student'), eq(users.branch, branch)));

        // Total projects from students in branch
        const branchStudents = await db.select({ id: users.id })
            .from(users)
            .where(and(eq(users.role, 'student'), eq(users.branch, branch)));

        const studentIds = branchStudents.map((s) => s.id);

        let totalProjects = 0;
        let approvedProjects = 0;
        let pendingProjects = 0;
        let averageStars = 0;
        const domainCounts = {};

        if (studentIds.length > 0) {
            const branchProjects = await db.select()
                .from(projects)
                .where(and(inArray(projects.studentId, studentIds), visibleTo(req.user)));

            totalProjects = branchProjects.length;
            approvedProjects = branchProjects.filter((p) => p.status === 'approved').length;
            pendingProjects = branchProjects.filter((p) => p.status === 'pending').length;
            averageStars = totalProjects > 0
                ? Math.round(branchProjects.reduce((sum, p) => sum + p.stars, 0) / totalProjects * 10) / 10
                : 0;

            for (const p of branchProjects) {
                if (Array.isArray(p.domainTags)) {
                    for (const tag of p.domainTags) {
                        domainCounts[tag] = (domainCounts[tag] || 0) + 1;
                    }
                }
            }
        }

        res.status(200).json({
            branch,
            totalStudents: studentCount?.total || 0,
            totalProjects,
            approvedProjects,
            pendingProjects,
            averageStars,
            domainDistribution: Object.entries(domainCounts).map(([domain, count]) => ({
                domain,
                count,
            })),
        });
    } catch (error) {
        logger.error('ANALYTICS', `Department stats failed for branch=${req.params.branch}`, error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/analytics/top-students
 * Ranked by the average review (1 to 5 stars), always with the number of
 * reviews behind it. Students nobody has reviewed come last, marked as such;
 * completed phases are reported but do not affect the order.
 */
const getTopStudents = async (req, res) => {
    try {
        const db = getDB();
        const { domain, limit: queryLimit } = req.query;
        const limitNum = Math.min(100, Math.max(1, parseInt(queryLimit) || 50));

        const allProjects = await db.select({
            id: projects.id,
            domainTags: projects.domainTags,
            stars: projects.stars,
            studentId: projects.studentId,
            studentName: users.username,
            studentEmail: users.email,
            studentBranch: users.branch,
        })
            .from(projects)
            .innerJoin(users, eq(projects.studentId, users.id))
            .where(visibleTo(req.user));

        const matching = domain
            ? allProjects.filter((p) => Array.isArray(p.domainTags)
                && p.domainTags.some((tag) => tag.toLowerCase().includes(domain.toLowerCase())))
            : allProjects;

        const reviews = matching.length === 0 ? [] : await db
            .select({ projectId: feedback.projectId, rating: feedback.rating })
            .from(feedback)
            .where(inArray(feedback.projectId, matching.map((p) => p.id)));

        const byStudent = new Map();
        const ownerOf = new Map();
        for (const p of matching) {
            ownerOf.set(p.id, p.studentId);
            if (!byStudent.has(p.studentId)) {
                byStudent.set(p.studentId, {
                    studentId: p.studentId,
                    studentName: p.studentName,
                    ...(isStaff(req.user) ? { studentEmail: p.studentEmail } : {}),
                    branch: p.studentBranch,
                    projectCount: 0,
                    phasesComplete: 0,
                    ratings: [],
                    domains: new Set(),
                });
            }
            const student = byStudent.get(p.studentId);
            student.projectCount += 1;
            student.phasesComplete += p.stars;
            if (Array.isArray(p.domainTags)) p.domainTags.forEach((tag) => student.domains.add(tag));
        }
        for (const review of reviews) byStudent.get(ownerOf.get(review.projectId)).ratings.push(review.rating);

        const students = [...byStudent.values()]
            .map(({ ratings, domains, ...student }) => ({
                ...student,
                domains: [...domains],
                reviewCount: ratings.length,
                averageRating: ratings.length
                    ? Math.round((ratings.reduce((sum, r) => sum + r, 0) / ratings.length) * 10) / 10
                    : null,
            }))
            .sort((x, y) => (y.averageRating ?? 0) - (x.averageRating ?? 0)
                || y.reviewCount - x.reviewCount
                || x.studentName.localeCompare(y.studentName))
            .slice(0, limitNum);

        res.status(200).json({ message: 'Top students retrieved', students, domain: domain || 'all' });
    } catch (error) {
        logger.error('ANALYTICS', 'Get top students failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/analytics/status-distribution
 */
const getProjectStatusDistribution = async (req, res) => {
    try {
        const db = getDB();
        const { branch } = req.query;

        let allProjects;
        if (branch) {
            const branchStudents = await db.select({ id: users.id }).from(users)
                .where(and(eq(users.role, 'student'), eq(users.branch, branch)));
            const ids = branchStudents.map(s => s.id);
            allProjects = ids.length > 0
                ? await db.select({ status: projects.status }).from(projects).where(inArray(projects.studentId, ids))
                : [];
        } else {
            allProjects = await db.select({ status: projects.status }).from(projects);
        }

        const counts = {};
        for (const p of allProjects) {
            counts[p.status] = (counts[p.status] || 0) + 1;
        }

        const distribution = Object.entries(counts).map(([status, value]) => ({
            name: status.replace('_', ' '),
            value,
        }));

        res.status(200).json({ distribution });
    } catch (error) {
        logger.error('ANALYTICS', 'Status distribution failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/analytics/monthly-trend
 */
const getMonthlyProjectTrend = async (req, res) => {
    try {
        const db = getDB();
        const { branch } = req.query;

        let allProjects;
        if (branch) {
            const branchStudents = await db.select({ id: users.id }).from(users)
                .where(and(eq(users.role, 'student'), eq(users.branch, branch)));
            const ids = branchStudents.map(s => s.id);
            allProjects = ids.length > 0
                ? await db.select({ createdAt: projects.createdAt }).from(projects).where(inArray(projects.studentId, ids))
                : [];
        } else {
            allProjects = await db.select({ createdAt: projects.createdAt }).from(projects);
        }

        const now = new Date();
        const months = [];
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({
                key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
                label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
            });
        }

        const trend = months.map(m => {
            const cnt = allProjects.filter(p => {
                const d = new Date(p.createdAt);
                return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === m.key;
            }).length;
            return { month: m.label, projects: cnt };
        });

        res.status(200).json({ trend });
    } catch (error) {
        logger.error('ANALYTICS', 'Monthly trend failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/analytics/student-summary/:userId
 */
const getStudentAnalyticsSummary = async (req, res) => {
    try {
        const db = getDB();
        const userId = parseInt(req.params.userId);

        if (!canViewStudentRecords(req.user, userId)) {
            return res.status(403).json({ message: 'You can only see your own analytics.' });
        }

        const studentProjects = await db.select().from(projects).where(belongsTo(userId));

        const statusCounts = {};
        let totalStars = 0;
        let totalPhases = 0;
        let completedPhases = 0;
        const domainCounts = {};

        for (const p of studentProjects) {
            statusCounts[p.status] = (statusCounts[p.status] || 0) + 1;
            totalStars += p.stars || 0;
            if (Array.isArray(p.domainTags)) {
                for (const tag of p.domainTags) {
                    domainCounts[tag] = (domainCounts[tag] || 0) + 1;
                }
            }
        }

        for (const p of studentProjects) {
            const phases = await db.select().from(projectPhases).where(eq(projectPhases.projectId, p.id));
            totalPhases += phases.length;
            completedPhases += phases.filter(ph => ph.completed).length;
        }

        let totalFiles = 0;
        for (const p of studentProjects) {
            const [fileCount] = await db.select({ total: count() }).from(projectFiles).where(eq(projectFiles.projectId, p.id));
            totalFiles += fileCount?.total || 0;
        }

        let totalFeedback = 0;
        for (const p of studentProjects) {
            const [fbCount] = await db.select({ total: count() }).from(feedback).where(eq(feedback.projectId, p.id));
            totalFeedback += fbCount?.total || 0;
        }

        const statusDistribution = Object.entries(statusCounts).map(([name, value]) => ({
            name: name.replace('_', ' '),
            value,
        }));

        const domainDistribution = Object.entries(domainCounts).map(([name, value]) => ({
            name,
            value,
        }));

        res.status(200).json({
            totalProjects: studentProjects.length,
            totalStars,
            totalPhases,
            completedPhases,
            phaseCompletionRate: totalPhases > 0 ? Math.round((completedPhases / totalPhases) * 100) : 0,
            totalFiles,
            totalFeedback,
            statusDistribution,
            domainDistribution,
        });
    } catch (error) {
        logger.error('ANALYTICS', `Student summary failed for userId=${req.params.userId}`, error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

module.exports = { getSkillRadar, getDepartmentStats, getTopStudents, getProjectStatusDistribution, getMonthlyProjectTrend, getStudentAnalyticsSummary };
