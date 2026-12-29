const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');
const { requireNumericId } = require('../middleware/params');
const { validate } = require('../middleware/validate.middleware');
const { approvalSchema } = require('../validators/schemas');
const { getPendingAccounts, decideAccount } = require('../controllers/admin.controller');

router.use(authenticate, authorize('admin'));
router.param('id', requireNumericId);

router.get('/approvals', getPendingAccounts);
router.patch('/approvals/:id', validate({ body: approvalSchema }), decideAccount);

module.exports = router;
