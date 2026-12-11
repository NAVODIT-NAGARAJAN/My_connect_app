const test = require('node:test');
const assert = require('node:assert/strict');

const { errorHandler } = require('../middleware/errorHandler');
const { AuthenticationError, ValidationError } = require('../utils/errors');

function run(error) {
    const res = {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            return this;
        }
    };

    errorHandler(error, { method: 'GET', originalUrl: '/test' }, res, () => {});
    return res;
}

test('expired JWT becomes a 401 with a stable code', () => {
    const error = new Error('jwt expired');
    error.name = 'TokenExpiredError';

    const res = run(error);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, 'TOKEN_EXPIRED');
});

test('invalid JWT becomes a 401 with a stable code', () => {
    const error = new Error('invalid signature');
    error.name = 'JsonWebTokenError';

    const res = run(error);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, 'INVALID_TOKEN');
});

test('application auth errors keep their own code', () => {
    const res = run(new AuthenticationError('This account is inactive.', 'ACCOUNT_INACTIVE'));

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, 'ACCOUNT_INACTIVE');
    assert.equal(res.body.message, 'This account is inactive.');
});

test('validation errors include details', () => {
    const res = run(new ValidationError('Validation failed.', ['name is required.']));

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body.details, ['name is required.']);
});

test('unknown errors do not leak the message', () => {
    const res = run(new Error('database password is abc'));

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.message, 'Internal server error.');
});
