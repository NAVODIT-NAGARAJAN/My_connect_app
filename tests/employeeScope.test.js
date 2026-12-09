const test = require('node:test');
const assert = require('node:assert/strict');

const { resolveNewAccountScope } = require('../routes/employeeRoutes');

const ORG_A = '64b000000000000000000001';
const ORG_B = '64b000000000000000000002';
const BRANCH_A = '64b000000000000000000011';

const orgAdmin = { role: 'org_admin', organizationId: ORG_A, branchId: null };
const branchManager = {
    role: 'branch_manager',
    organizationId: ORG_A,
    branchId: BRANCH_A
};

test('org admin always creates inside the own organization', () => {
    const scope = resolveNewAccountScope(orgAdmin, {
        role: 'employee',
        organizationId: ORG_B,
        branchId: BRANCH_A
    });

    assert.equal(scope.organizationId, ORG_A);
    assert.equal(scope.branchId, BRANCH_A);
});

test('org admin cannot create a super admin', () => {
    assert.throws(
        () => resolveNewAccountScope(orgAdmin, { role: 'super_admin' }),
        /cannot create a super admin/
    );
});

test('branch manager is pinned to own branch and employee role', () => {
    const scope = resolveNewAccountScope(branchManager, {
        role: 'employee',
        branchId: ORG_B
    });

    assert.equal(scope.branchId, BRANCH_A);
    assert.equal(scope.organizationId, ORG_A);
});

test('branch manager cannot create a manager', () => {
    assert.throws(
        () => resolveNewAccountScope(branchManager, { role: 'branch_manager' }),
        /only create employees/
    );
});

test('plain employee cannot create accounts', () => {
    assert.throws(
        () =>
            resolveNewAccountScope(
                { role: 'employee', organizationId: ORG_A, branchId: BRANCH_A },
                {}
            ),
        /cannot create employee accounts/
    );
});

test('super admin must name the target organization', () => {
    assert.throws(
        () =>
            resolveNewAccountScope(
                { role: 'super_admin', organizationId: null },
                { role: 'org_admin' }
            ),
        /organizationId must be a valid identifier/
    );
});
