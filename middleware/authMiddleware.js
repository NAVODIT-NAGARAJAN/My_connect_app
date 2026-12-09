const { AuthenticationError } = require('../utils/errors');
const { verifyAccessToken } = require('../utils/tokens');
const Employee = require('../models/Employee');

function defaultFindEmployeeById(id) {
    return Employee.findById(id).lean();
}

// Turn a jsonwebtoken error into one application error, so every auth
// failure leaves the API through the central error handler.
function toAuthenticationError(error) {
    if (error instanceof AuthenticationError) {
        return error;
    }

    if (error.name === 'TokenExpiredError') {
        return new AuthenticationError('Token has expired.', 'TOKEN_EXPIRED');
    }

    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
        return new AuthenticationError('Invalid token.', 'INVALID_TOKEN');
    }

    if (/JWT_SECRET is not configured/.test(error.message || '')) {
        // A missing secret is a server fault, not a client fault.
        return error;
    }

    return new AuthenticationError('Invalid or expired token.');
}

// The middleware is created by a factory so tests can inject a fake
// employee lookup without a database.
function createAuthMiddleware({ findEmployeeById = defaultFindEmployeeById } = {}) {
    return async function authMiddleware(req, res, next) {
        try {
            const authHeader = req.headers.authorization;

            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                throw new AuthenticationError(
                    'Access denied. Token required.',
                    'TOKEN_REQUIRED'
                );
            }

            const token = authHeader.slice('Bearer '.length).trim();

            if (!token) {
                throw new AuthenticationError(
                    'Access denied. Token required.',
                    'TOKEN_REQUIRED'
                );
            }

            const decoded = verifyAccessToken(token);

            if (!decoded || !decoded.sub) {
                throw new AuthenticationError('Invalid token.', 'INVALID_TOKEN');
            }

            // Reload the employee so a deactivated account or a changed role
            // takes effect without waiting for the token to expire.
            const employee = await findEmployeeById(decoded.sub);

            if (!employee) {
                throw new AuthenticationError('Invalid token.', 'INVALID_TOKEN');
            }

            if (employee.isActive === false) {
                throw new AuthenticationError(
                    'This account is inactive.',
                    'ACCOUNT_INACTIVE'
                );
            }

            // The token organization must still match the stored employee.
            const tokenOrg = decoded.organizationId || null;
            const storedOrg = employee.organizationId
                ? String(employee.organizationId)
                : null;

            if (tokenOrg !== storedOrg) {
                throw new AuthenticationError(
                    'Token is out of date. Log in again.',
                    'TOKEN_STALE'
                );
            }

            req.user = {
                id: String(employee._id),
                employeeId: employee.employeeId,
                name: employee.name,
                role: employee.role,
                organizationId: storedOrg,
                branchId: employee.branchId ? String(employee.branchId) : null
            };

            return next();
        } catch (error) {
            return next(toAuthenticationError(error));
        }
    };
}

module.exports = createAuthMiddleware();
module.exports.createAuthMiddleware = createAuthMiddleware;
module.exports.toAuthenticationError = toAuthenticationError;
