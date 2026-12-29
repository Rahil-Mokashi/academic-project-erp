const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validate.middleware');
const { announcementSchema } = require('../validators/schemas');
const { getAnnouncements, createAnnouncement } = require('../controllers/announcement.controller');

router.get('/', authenticate, authorize('student', 'teacher', 'admin'), getAnnouncements);
router.post('/', authenticate, authorize('teacher', 'admin'), validate({ body: announcementSchema }), createAnnouncement);

module.exports = router;
