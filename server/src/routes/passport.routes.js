const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');
const { requireNumericId } = require('../middleware/params');
const { getPassport, getShare, createShare, revokeShare, getSharedPassport } = require('../controllers/passport.controller');

const router = express.Router();
router.param('userId', requireNumericId);
router.get('/share', authenticate, authorize('student'), getShare);
router.post('/share', authenticate, authorize('student'), createShare);
router.delete('/share', authenticate, authorize('student'), revokeShare);
router.get('/:userId', authenticate, getPassport);

const publicRouter = express.Router();
publicRouter.get('/passport/:token', getSharedPassport);

module.exports = { router, publicRouter };
