const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireNumericId } = require('../middleware/params');
const { getPortfolio } = require('../controllers/project.controller');

router.param('userId', requireNumericId);
router.get('/:userId', authenticate, getPortfolio);

module.exports = router;
