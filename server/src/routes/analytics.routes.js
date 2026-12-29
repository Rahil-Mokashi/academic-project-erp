const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');
const { requireNumericId } = require('../middleware/params');
const { getSkillRadar, getDepartmentStats, getTopStudents, getProjectStatusDistribution, getMonthlyProjectTrend, getStudentAnalyticsSummary } = require('../controllers/analytics.controller');

// Branch and cohort figures are for reviewers, not for students.
const reviewers = [authenticate, authorize('teacher', 'admin', 'expert')];

router.param('userId', requireNumericId);

router.get('/skills/:userId', authenticate, getSkillRadar);
router.get('/department/:branch', reviewers, getDepartmentStats);
router.get('/top-students', reviewers, getTopStudents);
router.get('/status-distribution', reviewers, getProjectStatusDistribution);
router.get('/monthly-trend', reviewers, getMonthlyProjectTrend);
router.get('/student-summary/:userId', authenticate, getStudentAnalyticsSummary);

module.exports = router;
