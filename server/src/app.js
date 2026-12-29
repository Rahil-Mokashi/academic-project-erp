const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const logger = require('./utils/logger');
const requestLogger = require('./middleware/requestLogger');
const { globalLimiter, uploadLimiter, projectWriteLimiter } = require('./middleware/rateLimits');
const { sanitizeInput, preventParamPollution } = require('./middleware/security');

// Import routes
const authRoutes = require('./routes/auth.routes');
const projectRoutes = require('./routes/project.routes');
const studentRoutes = require('./routes/student.routes');
const userRoutes = require('./routes/user.routes');
const feedbackRoutes = require('./routes/feedback.routes');
const notificationRoutes = require('./routes/notification.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const fileRoutes = require('./routes/file.routes');
const portfolioRoutes = require('./routes/portfolio.routes');
const reportRoutes = require('./routes/report.routes');
const categoryRoutes = require('./routes/category.routes');
const announcementRoutes = require('./routes/announcement.routes');
const { router: passportRoutes, publicRouter } = require('./routes/passport.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();

// Behind a proxy (Render sets one), the client address is in X-Forwarded-For.
// TRUST_PROXY is the number of proxies to trust; leave it unset when there is
// none, or clients could fake their address and dodge the rate limits.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || false);

// ─── Request Logging ───
app.use(requestLogger);

// ─── Security Middleware ───
app.use(helmet());

// CORS configuration
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',');
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (Postman, curl, etc.)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        logger.warn('CORS', `Blocked request from origin: ${origin}`);
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
}));

// Rate limits: see middleware/rateLimits.js
app.use(globalLimiter);

// Body parsing (JSON only, multipart handled by custom middleware)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ─── Input Sanitization & Parameter Pollution Prevention ───
app.use(sanitizeInput);
app.use(preventParamPollution);

// ─── Health Check ───
app.get('/health', (req, res) => {
    logger.info('HEALTH', 'Health check ping');
    res.status(200).json({
        status: 'Server is running',
        timestamp: new Date().toISOString(),
    });
});

// ─── Routes ───
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectWriteLimiter, projectRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/files', uploadLimiter, fileRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/passport', passportRoutes);
app.use('/api/public', publicRouter);
app.use('/api/admin', adminRoutes);

// ─── 404 Handler ───
app.use((req, res) => {
    logger.warn('ROUTER', `Route not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ message: 'Route not found.' });
});

// ─── Error Handler ───
app.use((err, req, res, next) => {
    if (err.message === 'Not allowed by CORS') {
        logger.warn('CORS', `Policy violation — ${req.method} ${req.originalUrl}`);
        return res.status(403).json({ message: 'CORS policy violation.' });
    }
    // Malformed JSON, oversized bodies and similar are the client's mistake.
    if (err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({ message: 'The request could not be read.' });
    }
    logger.error('SERVER', `Unhandled error on ${req.method} ${req.originalUrl}`, err);
    res.status(500).json({ message: 'Internal Server Error.' });
});

module.exports = app;
