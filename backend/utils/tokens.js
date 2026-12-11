const jwt = require('jsonwebtoken');

const { getConfig } = require('../config/env');

const ALGORITHM = 'HS256';

function signOptions(config, expiresIn) {
    return {
        algorithm: ALGORITHM,
        expiresIn: expiresIn || config.jwtExpiresIn,
        issuer: config.jwtIssuer,
        audience: config.jwtAudience
    };
}

function verifyOptions(config) {
    return {
        algorithms: [ALGORITHM],
        issuer: config.jwtIssuer,
        audience: config.jwtAudience
    };
}

// Builds the token payload from the employee document. Organization and
// branch travel in the token, but the auth middleware still reloads the
// employee so deactivation and role changes take effect immediately.
function buildPayload(employee) {
    return {
        sub: String(employee._id || employee.id),
        employeeId: employee.employeeId,
        organizationId: employee.organizationId ? String(employee.organizationId) : null,
        branchId: employee.branchId ? String(employee.branchId) : null,
        role: employee.role
    };
}

function signAccessToken(employee, options = {}) {
    const config = options.config || getConfig();

    if (!config.jwtSecret) {
        throw new Error('JWT_SECRET is not configured.');
    }

    return jwt.sign(
        buildPayload(employee),
        config.jwtSecret,
        signOptions(config, options.expiresIn)
    );
}

function verifyAccessToken(token, options = {}) {
    const config = options.config || getConfig();

    if (!config.jwtSecret) {
        throw new Error('JWT_SECRET is not configured.');
    }

    return jwt.verify(token, config.jwtSecret, verifyOptions(config));
}

module.exports = {
    ALGORITHM,
    buildPayload,
    signAccessToken,
    verifyAccessToken
};
