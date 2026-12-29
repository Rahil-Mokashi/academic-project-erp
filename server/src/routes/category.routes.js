const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireNumericId } = require('../middleware/params');
const { authorize } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validate.middleware');
const { createCategorySchema } = require('../validators/schemas');
const { createCategory, getCategories, deleteCategory } = require('../controllers/category.controller');

router.param('id', requireNumericId);

// Get all categories (any authenticated user)
router.get('/', authenticate, getCategories);

// Create category (teacher/admin only)
router.post('/', authenticate, authorize('teacher', 'admin'), validate({ body: createCategorySchema }), createCategory);

// Delete category (teacher/admin only)
router.delete('/:id', authenticate, authorize('teacher', 'admin'), deleteCategory);

module.exports = router;
