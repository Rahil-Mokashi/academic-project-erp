const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireNumericId } = require('../middleware/params');
const { parseMultipartFiles, requireStorageForFiles } = require('../middleware/upload');
const { uploadFile, getFileUrl, getFileUrlById, deleteFile } = require('../controllers/file.controller');

router.param('fileId', requireNumericId);

router.post('/upload', authenticate, parseMultipartFiles, requireStorageForFiles, uploadFile);
router.get('/by-id/:fileId', authenticate, getFileUrlById);
router.get('/:key', authenticate, getFileUrl);
router.delete('/:key', authenticate, deleteFile);

module.exports = router;
