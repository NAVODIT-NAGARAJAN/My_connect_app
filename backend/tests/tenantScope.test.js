const test = require('node:test');
const assert = require('node:assert/strict');

const {
    tenantFilter,
    branchFilter,
    assertSameOrganization,
    isCrossTenant
} = require('../utils/tenantScope');

const ORG_A = '64b000000000000000000001';
const ORG_B = '64b000000000000000000002';
const BRANCH_A = '64b000000000000000000011';

const orgAdmin = {
    role: 'org_admin',
    organizationId: ORG_A,
    branchId: null
};

test('tenantFilter pins queries to the caller organization', () => {
    const filter = tenantFilter(orgAdmin, { isActive: true });

    assert.deepEqual(filter, { isActive: true, organizationId: ORG_A });
});

test('tenantFilter does not let a caller override organizationId', () => {
    const filter = tenantFilter(orgAdmin, { organizationId: ORG_B });

    assert.equal(filter.organizationId, ORG_A);
});

test('tenantFilter allows a central super admin with no organization', () => {
    const filter = tenantFilter({ role: 'super_admin', organizationId: null });

    assert.deepEqual(filter, {});
    assert.equal(isCrossTenant({ role: 'super_admin', organizationId: null }), true);
});

test('tenantFilter rejects a super admin that is still bound to an org', () => {
    const user = { role: 'super_admin', organizationId: ORG_A };

    assert.equal(isCrossTenant(user), false);
    assert.deepEqual(tenantFilter(user), { organizationId: ORG_A });
});

test('tenantFilter fails closed without a user or organization', () => {
    assert.throws(() => tenantFilter(null), /No authenticated user/);
    assert.throws(
        () => tenantFilter({ role: 'employee', organizationId: null }),
        /not linked to an organization/
    );
});

test('branchFilter limits a branch manager to the own branch', () => {
    const filter = branchFilter(
        { role: 'branch_manager', branchId: BRANCH_A },
        {}
    );

    assert.deepEqual(filter, { branchId: BRANCH_A });
});

test('assertSameOrganization blocks a cross-organization target', () => {
    assert.throws(() => assertSameOrganization(orgAdmin, ORG_B), /another organization/);
    assert.doesNotThrow(() => assertSameOrganization(orgAdmin, ORG_A));
});
