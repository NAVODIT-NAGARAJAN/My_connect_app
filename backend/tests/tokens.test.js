const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'test-secret-for-unit-tests';

const { buildPayload, signAccessToken, verifyAccessToken } = require('../utils/tokens');

const ORG_A = '64b000000000000000000001';
const BRANCH_A = '64b000000000000000000011';

test('token carries tenant claims and verifies', () => {
    const employee = {
        _id: '64b000000000000000000099',
        employeeId: 'EMP001',
        organizationId: ORG_A,
        branchId: BRANCH_A,
        role: 'employee'
    };

    const payload = buildPayload(employee);
    assert.equal(payload.organizationId, ORG_A);
    assert.equal(payload.branchId, BRANCH_A);

    const token = signAccessToken(employee);
    const decoded = verifyAccessToken(token);

    assert.equal(decoded.sub, '64b000000000000000000099');
    assert.equal(decoded.organizationId, ORG_A);
    assert.equal(decoded.role, 'employee');
});

test('super admin token has a null organization', () => {
    const payload = buildPayload({
        _id: '64b000000000000000000098',
        employeeId: 'ADMIN001',
        organizationId: null,
        branchId: null,
        role: 'super_admin'
    });

    assert.equal(payload.organizationId, null);
});

test('a tampered token is rejected', () => {
    const token = signAccessToken({
        _id: '64b000000000000000000097',
        employeeId: 'EMP002',
        role: 'employee'
    });

    assert.throws(() => verifyAccessToken(`${token}x`));
});
