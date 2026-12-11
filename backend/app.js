const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');

const authRoutes = require('./routes/authRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const branchRoutes = require('./routes/branchRoutes');
const organizationRoutes = require('./routes/organizationRoutes');
const customerRoutes = require('./routes/customerRoutes');
const leadRoutes = require('./routes/leadRoutes');
const followUpRoutes = require('./routes/followUpRoutes');
const telephonyConfigRoutes = require('./routes/telephonyConfigRoutes');
const telephonyWebhookRoutes = require('./routes/telephonyWebhookRoutes');
const callLogRoutes = require('./routes/callLogRoutes');
const reportingRoutes = require('./routes/reportingRoutes');
const operationsRoutes = require('./routes/operationsRoutes');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { getConfig } = require('./config/env');

// Default development origins. In production CORS_ORIGINS must be set.
const DEV_ORIGINS = [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173'
];

function buildCorsOptions(config) {
    const allowlist =
        config.corsOrigins.length > 0
            ? config.corsOrigins
            : config.isProduction
              ? []
              : DEV_ORIGINS;

    return {
        origin(origin, callback) {
            // No Origin header: server-to-server calls and curl.
            if (!origin) {
                return callback(null, true);
            }

            if (allowlist.includes(origin)) {
                return callback(null, true);
            }

            const error = new Error('Origin not allowed by CORS.');
            error.statusCode = 403;
            error.code = 'CORS_ORIGIN_DENIED';
            error.isOperational = true;
            return callback(error);
        },
        credentials: false,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS']
    };
}

function buildLoginRateLimiter(config, max) {
    return rateLimit({
        windowMs: config.loginRateLimitWindowMs,
        limit: max || config.loginRateLimitMax,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        // Successful logins should not block a user who logs in often.
        skipSuccessfulRequests: true,
        handler(req, res) {
            res.status(429).json({
                message: 'Too many login attempts. Try again later.',
                code: 'RATE_LIMITED'
            });
        }
    });
}

// The express app is separate from the server bootstrap so tests and future
// tooling can load it without opening a port.
function createApp(options = {}) {
    const config = options.config || getConfig();
    const app = express();

    app.disable('x-powered-by');

    if (config.trustProxy) {
        app.set('trust proxy', 1);
    }

    app.use(helmet());
    app.use((req, res, next) => {
        req.id = req.headers['x-request-id'] || crypto.randomUUID();
        res.setHeader('x-request-id', req.id);
        next();
    });
    app.use(cors(buildCorsOptions(config)));
    app.use(express.json({
        limit: '100kb',
        verify(req, _res, buffer) {
            if (req.originalUrl.startsWith('/api/telephony/webhooks/')) req.rawBody = Buffer.from(buffer);
        }
    }));

    // The built frontend mounts at `/` in production (see the static block
    // below). When no build exists, this JSON response is the smoke signal.
    app.get('/', (req, res, next) => {
        const fs = require('fs');
        const path = require('path');
        const indexPath = path.join(__dirname, '..', 'frontend', 'dist', 'index.html');
        if (fs.existsSync(indexPath)) {
            return res.sendFile(indexPath);
        }
        return res.json({ message: 'MY CONNECT backend is running' });
    });

    app.get('/health', (req, res) => {
        const mongoose = require('mongoose');
        const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
        const dbState = states[mongoose.connection.readyState] || 'unknown';

        res.status(dbState === 'connected' ? 200 : 503).json({
            status: dbState === 'connected' ? 'ok' : 'degraded',
            database: dbState,
            uptime: process.uptime(),
            memory: {
                rssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
                heapUsedMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
            }
        });
    });

    app.use('/api/auth', buildLoginRateLimiter(config, options.loginRateLimitMax));
    app.use('/api/auth', authRoutes);
    app.use('/api/organizations', organizationRoutes);
    // /api/employee kept as an alias for the existing frontend calls.
    app.use('/api/employees', employeeRoutes);
    app.use('/api/employee', employeeRoutes);
    app.use('/api/branches', branchRoutes);
    app.use('/api/customers', customerRoutes);
    app.use('/api/leads', leadRoutes);
    app.use('/api/follow-ups', followUpRoutes);
    app.use('/api/telephony/config', telephonyConfigRoutes);
    app.use('/api/telephony/webhooks', telephonyWebhookRoutes);
    app.use('/api/call-logs', callLogRoutes);
    app.use('/api/reports', reportingRoutes);
    app.use('/api/operations', operationsRoutes);

    // Production: serve the built frontend from the same process. The build
    // output is gitignored, so this only activates when frontend/dist exists
    // (local `npm run build`, container image, or CI artifact). API and
    // socket paths are excluded so routing stays with the backend.
    const fs = require('fs');
    const path = require('path');
    const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
    if (fs.existsSync(path.join(frontendDist, 'index.html'))) {
        app.use(express.static(frontendDist));
        app.get('*', (req, res, next) => {
            if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) return next();
            return res.sendFile(path.join(frontendDist, 'index.html'));
        });
    }

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

module.exports = createApp;
module.exports.buildCorsOptions = buildCorsOptions;
module.exports.DEV_ORIGINS = DEV_ORIGINS;
