const { ValidationError } = require('./errors');
const { requiredString } = require('./validators');

function pagination(query) {
    const pageValue = query.page === undefined ? 1 : Number.parseInt(query.page, 10);
    const limitValue = query.limit === undefined ? 25 : Number.parseInt(query.limit, 10);

    if (!Number.isInteger(pageValue) || pageValue < 1) {
        throw new ValidationError('page must be a positive integer.');
    }

    if (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 100) {
        throw new ValidationError('limit must be an integer between 1 and 100.');
    }

    return { page: pageValue, limit: limitValue };
}

function searchRegex(value, field = 'search') {
    if (value === undefined || value === '') {
        return null;
    }

    const search = requiredString(value, field, { max: 100 });
    return new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function optionalDate(value, field) {
    if (value === undefined || value === null || value === '') {
        return null;
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new ValidationError(`${field} must be a valid date.`);
    }

    return date;
}

function requiredDate(value, field) {
    const date = optionalDate(value, field);
    if (!date) {
        throw new ValidationError(`${field} is required.`);
    }
    return date;
}

function optionalNumber(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
    if (value === undefined || value === null || value === '') {
        return null;
    }

    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
        throw new ValidationError(`${field} must be a number between ${min} and ${max}.`);
    }

    return number;
}

function pageResponse(items, page, limit, total, key) {
    return {
        [key]: items,
        pagination: {
            page,
            limit,
            total,
            pages: total === 0 ? 0 : Math.ceil(total / limit)
        }
    };
}

module.exports = {
    pagination,
    searchRegex,
    optionalDate,
    requiredDate,
    optionalNumber,
    pageResponse
};
