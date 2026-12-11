// Single place that reads and validates environment configuration.
// Values are read on every call so tests can set the environment first.

const MIN_PRODUCTION_SECRET_LENGTH = 32;

function getConfig(env = process.env) {
    const nodeEnv = env.NODE_ENV || 'development';
    const isProduction = nodeEnv === 'production';

    return {
        nodeEnv,
        isProduction,
        port: Number.parseInt(env.PORT, 10) || 3000,
        host: (env.HOST || '127.0.0.1').trim(),
        mongodbUri: (env.MONGODB_URI || '').trim(),
        jwtSecret: (env.JWT_SECRET || '').trim(),
        jwtExpiresIn: env.JWT_EXPIRES_IN || '1d',
        jwtIssuer: env.JWT_ISSUER || 'myconnect-api',
        jwtAudience: env.JWT_AUDIENCE || 'myconnect-client',
        corsOrigins: (env.CORS_ORIGINS || '')
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        trustProxy: env.TRUST_PROXY === 'true',
        recordingStorage: {
            bucket: (env.RECORDING_STORAGE_BUCKET || '').trim(),
            endpoint: (env.RECORDING_STORAGE_ENDPOINT || '').trim().replace(/\/$/, ''),
            region: (env.RECORDING_STORAGE_REGION || 'auto').trim(),
            accessKeyId: (env.RECORDING_STORAGE_ACCESS_KEY_ID || '').trim(),
            secretAccessKey: (env.RECORDING_STORAGE_SECRET_ACCESS_KEY || '').trim(),
            publicBaseUrl: (env.RECORDING_STORAGE_PUBLIC_BASE_URL || '').trim().replace(/\/$/, '')
        },
        loginRateLimitMax: Number.parseInt(env.LOGIN_RATE_LIMIT_MAX, 10) || 10,
        loginRateLimitWindowMs:
            Number.parseInt(env.LOGIN_RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000
    };
}

// Throws with an actionable message. Used at process start, so a missing or
// weak setting stops the server instead of failing on the first request.
function assertConfig(env = process.env) {
    const config = getConfig(env);
    const problems = [];

    if (!config.mongodbUri) {
        problems.push('MONGODB_URI is not set (see .env.example).');
    } else if (!/^mongodb(\+srv)?:\/\//.test(config.mongodbUri)) {
        problems.push(
            'MONGODB_URI must start with mongodb:// or mongodb+srv://.'
        );
    }

    if (!config.jwtSecret) {
        problems.push('JWT_SECRET is not set (see .env.example).');
    } else if (
        config.isProduction &&
        config.jwtSecret.length < MIN_PRODUCTION_SECRET_LENGTH
    ) {
        problems.push(
            `JWT_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production.`
        );
    }

    if (config.isProduction && config.corsOrigins.length === 0) {
        problems.push(
            'CORS_ORIGINS is required in production (comma separated list).'
        );
    }

    if (config.corsOrigins.includes('*')) {
        problems.push('CORS_ORIGINS must list origins, not "*".');
    }

    if (problems.length > 0) {
        const error = new Error(
            `Invalid configuration:\n - ${problems.join('\n - ')}`
        );
        error.name = 'ConfigurationError';
        throw error;
    }

    return config;
}

// Safe description of the database target for logs and errors. Credentials
// are never included.
function describeMongoTarget(uri) {
    try {
        const parsed = new URL(uri);
        const db = (parsed.pathname || '').replace(/^\//, '') || '(default)';
        return `${parsed.protocol}//${parsed.host}/${db}`;
    } catch (error) {
        return '(unparseable MONGODB_URI)';
    }
}

// Turn a driver error into a short hint the operator can act on.
function mongoErrorHint(error) {
    const message = String(error.message || '');

    if (/whitelist|IP that isn't whitelisted|Could not connect to any servers/i.test(message)) {
        return 'Check that this machine IP is allowed in MongoDB Atlas Network Access, and that the cluster is running.';
    }

    if (/authentication failed|bad auth/i.test(message)) {
        return 'Check the database user name and password in MONGODB_URI.';
    }

    if (/ENOTFOUND|getaddrinfo/i.test(message)) {
        return 'The database host name could not be resolved. Check MONGODB_URI.';
    }

    if (/ECONNREFUSED/i.test(message)) {
        return 'No MongoDB server accepted the connection. Is it running on that host and port?';
    }

    if (/timed out|ETIMEDOUT/i.test(message)) {
        return 'The database did not answer in time. Check the network and the Atlas IP allowlist.';
    }

    return 'Check MONGODB_URI and that the database is reachable.';
}

module.exports = {
    getConfig,
    assertConfig,
    describeMongoTarget,
    mongoErrorHint,
    MIN_PRODUCTION_SECRET_LENGTH
};
