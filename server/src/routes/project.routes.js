const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validate.middleware');
const { parseMultipartFiles, requireStorageForFiles } = require('../middleware/upload');
const { requireNumericId } = require('../middleware/params');
const {
    createProjectSchema,
    updateProjectSchema,
    updateProjectStatusSchema,
    updatePhaseSchema,
    updatePhasesSchema,
    inviteMemberSchema,
    requestMentorSchema,
    deadlinesSchema,
    phaseNameSchema,
} = require('../validators/schemas');
const { getSimilarProjects, getOverlaps } = require('../controllers/similarity.controller');
const {
    createProject,
    getAllProjects,
    getProjectsByStudent,
    getProjectById,
    updateProject,
    deleteProject,
    updateProjectStatus,
    updateProjectPhase,
    updateProjectPhases,
    searchProjects,
    forkProject,
    inviteMember,
    respondToInvite,
    getMyInvitations,
    requestMentor,
    respondMentorRequest,
    setPhaseDeadlines,
    getOverduePhases,
    createPhase,
    renamePhase,
    deletePhase,
    uploadPhaseFile,
} = require('../controllers/project.controller');

for (const name of ['id', 'phaseId', 'studentId']) router.param(name, requireNumericId);

// Search must come before :id to avoid conflict
router.get('/search', authenticate, searchProjects);

// FR12: has this topic been done here before?
router.get('/similar', authenticate, authorize('student'), getSimilarProjects);
router.get('/overlaps', authenticate, authorize('teacher', 'admin'), getOverlaps);

// FR15: Overdue phases
router.get('/overdue', authenticate, authorize('student', 'teacher', 'admin'), getOverduePhases);

// FR7: Group invitations
router.get('/invitations/me', authenticate, getMyInvitations);
router.patch('/invitations/:id', authenticate, respondToInvite);

router.post('/', authenticate, authorize('student'), parseMultipartFiles, requireStorageForFiles, validate({ body: createProjectSchema }), createProject);
router.get('/', authenticate, getAllProjects);
router.get('/student/:studentId', authenticate, getProjectsByStudent);
router.get('/:id', authenticate, getProjectById);
router.patch('/:id', authenticate, validate({ body: updateProjectSchema }), updateProject);
router.delete('/:id', authenticate, deleteProject);
router.patch('/:id/status', authenticate, authorize('teacher', 'admin'), validate({ body: updateProjectStatusSchema }), updateProjectStatus);
router.patch('/:id/phase', authenticate, validate({ body: updatePhaseSchema }), updateProjectPhase);
router.patch('/:id/phases', authenticate, validate({ body: updatePhasesSchema }), updateProjectPhases);

// FR3/33: Fork
router.post('/:id/fork', authenticate, authorize('student'), forkProject);

// FR7: Invite member
router.post('/:id/invite', authenticate, authorize('student'), validate({ body: inviteMemberSchema }), inviteMember);

// FR9: Mentor request / respond
router.patch('/:id/mentor', authenticate, authorize('student'), validate({ body: requestMentorSchema }), requestMentor);
router.patch('/:id/mentor/respond', authenticate, authorize('teacher', 'admin'), respondMentorRequest);

// FR13: Teacher-set deadlines
router.patch('/:id/deadlines', authenticate, authorize('teacher', 'admin'), validate({ body: deadlinesSchema }), setPhaseDeadlines);

// Custom phase CRUD
router.post('/:id/phases/custom', authenticate, authorize('student'), validate({ body: phaseNameSchema }), createPhase);
router.patch('/:id/phases/:phaseId/rename', authenticate, authorize('student'), validate({ body: phaseNameSchema }), renamePhase);
router.delete('/:id/phases/:phaseId', authenticate, authorize('student'), deletePhase);

// Phase file upload (student owner or teacher mentor)
router.post('/:id/phases/:phaseId/files', authenticate, parseMultipartFiles, requireStorageForFiles, uploadPhaseFile);

module.exports = router;
