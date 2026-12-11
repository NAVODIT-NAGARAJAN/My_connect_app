const { ForbiddenError } = require('./errors');

// Roles that may act across organizations from the central dashboard.
const CROSS_TENANT_ROLES = new Set(['super_admin']);

// Returns true when the user is a central operator with no organization.
function isCrossTenant(user) {
    return Boolean(
        user &&
            CROSS_TENANT_ROLES.has(user.role) &&
            !user.organizationId
    );
}

// Adds the organization scope to a Mongo filter. Every data query on tenant
// owned collections must go through this function, so a request can never
// read or write another organization's data.
function tenantFilter(user, filter = {}) {
    if (!user) {
        throw new ForbiddenError('No authenticated user for this request.');
    }

    if (isCrossTenant(user)) {
        return { ...filter };
    }

    if (!user.organizationId) {
        throw new ForbiddenError('This account is not linked to an organization.');
    }

    return { ...filter, organizationId: user.organizationId };
}

// Branch scope for roles that may only see their own branch.
function branchFilter(user, filter = {}) {
    if (user && user.role === 'branch_manager') {
        if (!user.branchId) {
            throw new ForbiddenError('This manager is not linked to a branch.');
        }

        return { ...filter, branchId: user.branchId };
    }

    return filter;
}

// Confirms that a target organization matches the caller's organization,
// unless the caller is a central operator.
function assertSameOrganization(user, organizationId) {
    if (isCrossTenant(user)) {
        return;
    }

    if (!organizationId || String(organizationId) !== String(user.organizationId)) {
        throw new ForbiddenError('You cannot access data from another organization.');
    }
}

module.exports = {
    tenantFilter,
    branchFilter,
    assertSameOrganization,
    isCrossTenant
};
