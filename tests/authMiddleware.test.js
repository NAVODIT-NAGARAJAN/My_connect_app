const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'test-secret-for-unit-tests-that-is-long';
process.env.JWT_ISSUER = 'myconnect-api';
process.env.JWT_AUDIENCE = 'myconnect-client';

const createAuthMiddleware = require('../middleware/authMiddleware').createAuthMiddleware;
const { signAccessToken } = require('../utils/tokens');

const ORG_A = '64b000000000000000000001';
const BRANCH_A = '64b000000000000000000011';
const EMPLOYEE_ID = '64b000000000000000000099';

function makeEmployee(overrides = {}) {
    return {
        _id: EMPLOYEE_ID,
        employeeId: 'EMP001',
        name: 'Test Employee',
        role: 'employee',
        organizationId: ORG_A,
        branchId: BRANCH_A,
        isActive: true,
        ...overrides
    };
}

function tokenFor(employee = makeEmployee(), overrides = {}) {
    return signAccessToken({
        _id: employee._id,
        employeeId: employee.employeeId,
        organizationId: employee.organizationId,
        branchId: employee.branchId,
        role: employee.role,
        ...overrides
    });
}

// Runs the middleware and resolves with whatever it passed to next().
function run(middleware, headers) {
    return new Promise((resolve) => {
        const req = { headers };

        middleware(req, {}, (error) => {
            resolve({ req, error, nextCalled: !error });
        });
    });
}

test('rejects a request without a bearer token', async () => {
    const result = await run(createAuthMiddleware(), {});

    assert.equal(result.nextCalled, false);
    assert.equal(result.error.statusCode, 401);
    assert.equal(result.error.code, 'TOKEN_REQUIRED');
});

test('rejects a malformed token as invalid', async () => {
    const middleware = createAuthMiddleware({ findEmployeeById: async () => makeEmployee() });
    const result = await run(middleware, { authorization: 'Bearer not-a-jwt' });

    assert.equal(result.error.statusCode, 401);
    assert.equal(result.error.code, 'INVALID_TOKEN');
});

test('reports an expired token with its own code', async () => {
    const middleware = createAuthMiddleware({ findEmployeeById: async () => makeEmployee() });
    const expired = signAccessToken(makeEmployee(), { expiresIn: '-1s' });

    const result = await run(middleware, { authorization: `Bearer ${expired}` });

    assert.equal(result.error.statusCode, 401);
    assert.equal(result.error.code, 'TOKEN_EXPIRED');
});

test('rejects a token for an inactive account', async () => {
    const middleware = createAuthMiddleware({
        findEmployeeById: async () => makeEmployee({ isActive: false })
    });
    const result = await run(middleware, {
        authorization: `Bearer ${tokenFor()}`
    });

    assert.equal(result.error.statusCode, 401);
    assert.equal(result.error.code, 'ACCOUNT_INACTIVE');
});

test('rejects a token whose organization changed after issue', async () => {
    const middleware = createAuthMiddleware({
        findEmployeeById: async () => makeEmployee({ organizationId: '64b000000000000000000002' })
    });
    const result = await run(middleware, {
        authorization: `Bearer ${tokenFor()}`
    });

    assert.equal(result.error.statusCode, 401);
    assert.equal(result.error.code, 'TOKEN_STALE');
});

test('attaches the live employee scope to req.user', async () => {
    const middleware = createAuthMiddleware({
        findEmployeeById: async () => makeEmployee({ role: 'branch_manager' })
    });
    const result = await run(middleware, {
        authorization: `Bearer ${tokenFor()}`
    });

    assert.equal(result.nextCalled, true);
    assert.equal(result.req.user.organizationId, ORG_A);
    assert.equal(result.req.user.branchId, BRANCH_A);
    // The role comes from the database, not from the token.
    assert.equal(result.req.user.role, 'branch_manager');
});
