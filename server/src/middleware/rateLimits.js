const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { verifyAccessToken } = require('./auth.middleware');

const WINDOW_MS = 15 * 60 * 1000;
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Count signed-in people separately. A whole campus often shares one public
 * address, so counting by address alone would let one busy lab lock out the rest.
 * The token is verified, so a made-up one cannot buy a fresh allowance.
 */
function perPerson(req) {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (token) {
        try { return `user:${verifyAccessToken(token).id}`; } catch { /* fall back to the address */ }
    }
    return ipKeyGenerator(req.ip);
}

const limiter = (max, what, options = {}) => rateLimit({
    windowMs: WINDOW_MS,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: `Too many ${what}, please try again later.` },
    ...options,
});

const authMax = Number(process.env.AUTH_RATE_LIMIT) || (process.env.NODE_ENV === 'development' ? 100 : 10);

module.exports = {
    globalLimiter: limiter(300, 'requests', { keyGenerator: perPerson }),
    // Sign-in and token refresh: only failures count, by address, to slow down guessing.
    loginLimiter: limiter(authMax, 'authentication attempts', { skipSuccessfulRequests: true }),
    // Sign-up and password reset create records or send email, so every call counts.
    accountLimiter: limiter(authMax, 'account requests'),
    uploadLimiter: limiter(20, 'upload requests', { keyGenerator: perPerson, skip: (req) => READ_METHODS.has(req.method) }),
    projectWriteLimiter: limiter(30, 'project write requests', { keyGenerator: perPerson, skip: (req) => READ_METHODS.has(req.method) }),
};
