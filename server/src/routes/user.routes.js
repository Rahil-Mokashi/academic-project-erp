const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireNumericId } = require('../middleware/params');
const { authorize } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validate.middleware');
const { updateProfileSchema } = require('../validators/schemas');
const { getProfile, updateProfile, getUserById, searchUsers, getTeachers } = require('../controllers/user.controller');

router.param('id', requireNumericId);

router.get('/me', authenticate, getProfile);
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), updateProfile);
router.get('/teachers', authenticate, getTeachers);
router.get('/search', authenticate, authorize('teacher', 'admin', 'expert'), searchUsers);
router.get('/:id', authenticate, authorize('teacher', 'admin', 'expert'), getUserById);

module.exports = router;
