const test = require('node:test');
const assert = require('node:assert/strict');

const {
    requiredEmail,
    requiredEnum,
    requiredPassword,
    requiredObjectId,
    requiredString,
    ROLES
} = require('../utils/validators');

test('requiredString trims and rejects empty input', () => {
    assert.equal(requiredString('  hello  ', 'name'), 'hello');
    assert.throws(() => requiredString('   ', 'name'), /name is required/);
    assert.throws(() => requiredString(undefined, 'name'), /name is required/);
});

test('requiredEmail normalizes case and rejects invalid input', () => {
    assert.equal(requiredEmail('User@Example.COM'), 'user@example.com');
    assert.throws(() => requiredEmail('not-an-email'), /valid email/);
});

test('requiredEnum only accepts known roles', () => {
    assert.equal(requiredEnum('org_admin', 'role', ROLES), 'org_admin');
    assert.throws(() => requiredEnum('root', 'role', ROLES), /must be one of/);
});

test('requiredPassword enforces a minimum length', () => {
    assert.equal(requiredPassword('12345678'), '12345678');
    assert.throws(() => requiredPassword('short'), /at least 8/);
});

test('requiredObjectId accepts only 24 hex characters', () => {
    assert.equal(
        requiredObjectId('64b000000000000000000001', 'organizationId'),
        '64b000000000000000000001'
    );
    assert.throws(() => requiredObjectId('123', 'organizationId'), /valid identifier/);
    assert.throws(
        () => requiredObjectId('zzzzzzzzzzzzzzzzzzzzzzzz', 'organizationId'),
        /valid identifier/
    );
});
