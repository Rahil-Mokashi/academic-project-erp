const { eq, desc } = require('drizzle-orm');
const { getDB } = require('../config/db');
const { feedback, users, notifications } = require('../db/schema');
const { starsFromRubric } = require('../../../shared/scoring.js');
const logger = require('../utils/logger');
const { findVisibleProject, isOnTeam } = require('../policies/project.policy');

/**
 * POST /api/feedback
 */
const createFeedback = async (req, res) => {
    try {
        const db = getDB();
        const { projectId, comment, rubricScores } = req.body;
        const rating = req.body.rating ?? starsFromRubric(rubricScores);
        const reviewerId = req.user.id;

        // Verify project exists
        const project = await findVisibleProject(db, req.user, projectId);
        if (!project) {
            logger.warn('FEEDBACK', `Project id=${projectId} not found for feedback submission`);
            return res.status(404).json({ message: 'Project not found.' });
        }

        const [newFeedback] = await db.insert(feedback).values({
            projectId,
            reviewerId,
            rating,
            comment: comment || null,
            rubricScores: rubricScores || {},
        }).returning();

        // Create notification for project owner
        await db.insert(notifications).values({
            userId: project.studentId,
            title: 'New Feedback',
            message: `Your project "${project.title}" received new feedback with a rating of ${rating}/5.`,
            type: 'info',
        });

        logger.success('FEEDBACK', `Feedback submitted on project id=${projectId} by reviewer id=${reviewerId}`, `rating=${rating}`);
        res.status(201).json({
            message: 'Feedback submitted successfully',
            feedback: newFeedback,
        });
    } catch (error) {
        logger.error('FEEDBACK', 'Create feedback failed', error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

/**
 * GET /api/feedback/project/:projectId
 */
const getFeedbackByProject = async (req, res) => {
    try {
        const db = getDB();
        const projectId = parseInt(req.params.projectId);

        // Review comments are for the team, staff and experts, not for other students.
        const allowed = req.user.role === 'student'
            ? await isOnTeam(db, req.user, projectId)
            : await findVisibleProject(db, req.user, projectId);
        if (!allowed) return res.status(404).json({ message: 'Project not found.' });

        const feedbackList = await db.select({
            id: feedback.id,
            rating: feedback.rating,
            comment: feedback.comment,
            rubricScores: feedback.rubricScores,
            createdAt: feedback.createdAt,
            reviewerName: users.username,
            reviewerRole: users.role,
        })
            .from(feedback)
            .leftJoin(users, eq(feedback.reviewerId, users.id))
            .where(eq(feedback.projectId, projectId))
            .orderBy(desc(feedback.createdAt));

        res.status(200).json({
            message: 'Feedback retrieved successfully',
            feedback: feedbackList,
        });
    } catch (error) {
        logger.error('FEEDBACK', `Get feedback failed for project id=${req.params.projectId}`, error);
        res.status(500).json({ message: 'Internal Server Error.' });
    }
};

module.exports = { createFeedback, getFeedbackByProject };
