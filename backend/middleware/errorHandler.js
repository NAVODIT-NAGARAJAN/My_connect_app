const { ValidationError, AppError } = require('../utils/errors');
const logger = require('../utils/logger');

// One JSON error shape for the whole API.
function notFoundHandler(req, res) {
    res.status(404).json({
        message: `Route not found: ${req.method} ${req.originalUrl}`,
        code: 'ROUTE_NOT_FOUND'
    });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
    // jsonwebtoken failures that reach here without an application error.
    if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
            message: 'Token has expired.',
            code: 'TOKEN_EXPIRED'
        });
    }

    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
        return res.status(401).json({
            message: 'Invalid token.',
            code: 'INVALID_TOKEN'
        });
    }

    // Mongoose schema errors and duplicate keys are translated here.
    if (error.name === 'ValidationError' && error.errors) {
        const details = Object.values(error.errors).map((item) => item.message);
        return res.status(400).json({
            message: 'Validation failed.',
            code: 'VALIDATION_ERROR',
            details
        });
    }

    if (error.name === 'CastError') {
        return res.status(400).json({
            message: `Invalid value for ${error.path}.`,
            code: 'VALIDATION_ERROR'
        });
    }

    if (error.code === 11000) {
        const fields = Object.keys(error.keyValue || {});
        return res.status(409).json({
            message: 'A record with these values already exists.',
            code: 'DUPLICATE_KEY',
            details: fields
        });
    }

    // Body parser errors (bad JSON, payload too large).
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            message: 'Request body is not valid JSON.',
            code: 'INVALID_JSON'
        });
    }

    if (error.type === 'entity.too.large') {
        return res.status(413).json({
            message: 'Request body is too large.',
            code: 'PAYLOAD_TOO_LARGE'
        });
    }

    if (error instanceof AppError || error.isOperational) {
        const body = {
            message: error.message,
            code: error.code || 'ERROR'
        };

        if (error instanceof ValidationError && error.details) {
            body.details = error.details;
        }

        return res.status(error.statusCode || 500).json(body);
    }

    logger.error('Unhandled request error', {
        message: error.message,
        stack: error.stack,
        method: req.method,
        path: req.originalUrl
    });

    return res.status(500).json({
        message: 'Internal server error.',
        code: 'INTERNAL_ERROR'
    });
}

module.exports = { errorHandler, notFoundHandler };
