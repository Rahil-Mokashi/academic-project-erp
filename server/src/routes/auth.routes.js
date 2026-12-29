const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { loginLimiter, accountLimiter } = require('../middleware/rateLimits');
const { validate } = require('../middleware/validate.middleware');
const {
    signupSchema,
    loginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    updatePasswordSchema,
    refreshTokenSchema,
} = require('../validators/schemas');
const {
    signup,
    login,
    refresh,
    logout,
    updatePassword,
    forgotPassword,
    resetPassword,
} = require('../controllers/auth.controller');

router.post('/signup', accountLimiter, validate({ body: signupSchema }), signup);
router.post('/login', loginLimiter, validate({ body: loginSchema }), login);
router.post('/refresh', loginLimiter, validate({ body: refreshTokenSchema }), refresh);
router.post('/logout', loginLimiter, logout);
router.patch('/update-password', loginLimiter, authenticate, validate({ body: updatePasswordSchema }), updatePassword);
router.post('/forgot-password', accountLimiter, validate({ body: forgotPasswordSchema }), forgotPassword);
router.post('/reset-password/:token', accountLimiter, validate({ body: resetPasswordSchema }), resetPassword);

module.exports = router;
