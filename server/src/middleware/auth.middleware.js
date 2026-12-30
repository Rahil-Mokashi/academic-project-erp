const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

/**
 * Production will not start without its own secrets. Elsewhere a missing secret
 * is replaced by a random one, so there is never a published default to forge
 * tokens with; the cost is that a restart signs everybody out.
 */
function secretFrom(name) {
    const value = process.env[name];
    // The examples in .env.example start with "your-" and are public.
    if (value && !(process.env.NODE_ENV === 'production' && value.startsWith('your-'))) return value;
    if (process.env.NODE_ENV === 'production') {
        throw new Error(`${name} must be set to a private value in production.`);
    }
    logger.warn('AUTH', `${name} is not set. Using a random one until the next restart.`);
    return crypto.randomBytes(32).toString('hex');
}

const JWT_SECRET = secretFrom('JWT_SECRET');
const JWT_REFRESH_SECRET = secretFrom('JWT_REFRESH_SECRET');
if (process.env.NODE_ENV === 'production' && JWT_SECRET === JWT_REFRESH_SECRET) {
    // With one shared secret a 7-day refresh token would pass as an access token.
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different.');
}

function generateAccessToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function generateRefreshToken(payload) {
    return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });
}

function verifyAccessToken(token) {
    return jwt.verify(token, JWT_SECRET);
}

function verifyRefreshToken(token) {
    return jwt.verify(token, JWT_REFRESH_SECRET);
}

/**
 * Middleware to authenticate requests using JWT Bearer token.
 */
function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        logger.warn('AUTH', `Missing or malformed token — ${req.method} ${req.originalUrl}`);
        return res.status(401).json({ message: 'Authentication required. Please provide a valid token.' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = verifyAccessToken(token);
        req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
        logger.debug('AUTH', `Token verified for ${decoded.email} (${decoded.role})`);
        next();
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            logger.warn('AUTH', `Expired token used by — ${req.originalUrl}`);
            return res.status(401).json({ message: 'Token expired. Please refresh your token.' });
        }
        logger.warn('AUTH', `Invalid token on ${req.method} ${req.originalUrl} — ${err.message}`);
        return res.status(401).json({ message: 'Invalid token.' });
    }
}

module.exports = {
    JWT_SECRET,
    JWT_REFRESH_SECRET,
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    authenticate,
};
