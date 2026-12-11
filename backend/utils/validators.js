const { ValidationError } = require('./errors');

const ROLES = ['super_admin', 'org_admin', 'branch_manager', 'employee'];

function requiredString(value, field, { min = 1, max = 200 } = {}) {
    if (typeof value !== 'string' || value.trim().length < min) {
        throw new ValidationError(`${field} is required.`);
    }

    const trimmed = value.trim();

    if (trimmed.length > max) {
        throw new ValidationError(`${field} must be at most ${max} characters.`);
    }

    return trimmed;
}

function optionalString(value, field, { max = 500 } = {}) {
    if (value === undefined || value === null || value === '') {
        return undefined;
    }

    if (typeof value !== 'string') {
        throw new ValidationError(`${field} must be a string.`);
    }

    const trimmed = value.trim();

    if (trimmed.length > max) {
        throw new ValidationError(`${field} must be at most ${max} characters.`);
    }

    return trimmed || undefined;
}

function requiredEmail(value, field = 'email') {
    const email = requiredString(value, field, { max: 254 }).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ValidationError(`${field} must be a valid email address.`);
    }

    return email;
}

function requiredEnum(value, field, allowed) {
    if (!allowed.includes(value)) {
        throw new ValidationError(`${field} must be one of: ${allowed.join(', ')}.`);
    }

    return value;
}

function requiredPassword(value, field = 'password') {
    if (typeof value !== 'string' || value.length < 8) {
        throw new ValidationError(`${field} must be at least 8 characters.`);
    }

    if (value.length > 128) {
        throw new ValidationError(`${field} must be at most 128 characters.`);
    }

    return value;
}

// Accepts a Mongo ObjectId string. Kept dependency free on purpose.
function requiredObjectId(value, field) {
    if (typeof value !== 'string' || !/^[a-fA-F0-9]{24}$/.test(value.trim())) {
        throw new ValidationError(`${field} must be a valid identifier.`);
    }

    return value.trim();
}

module.exports = {
    ROLES,
    requiredString,
    optionalString,
    requiredEmail,
    requiredEnum,
    requiredPassword,
    requiredObjectId
};
