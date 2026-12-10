const { ForbiddenError, NotFoundError, ValidationError } = require('./errors');
const { tenantFilter, isCrossTenant } = require('./tenantScope');
const { requiredObjectId } = require('./validators');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');

function organizationForRequest(user, value) {
    if (isCrossTenant(user)) {
        return requiredObjectId(value, 'organizationId');
    }

    if (!user.organizationId) {
        throw new ForbiddenError('This account is not linked to an organization.');
    }

    return user.organizationId;
}

function scopedListFilter(
    user,
    query = {},
    {
        assignedToEmployee = false,
        ownerEmployee = false,
        requireOrganization = true
    } = {}
) {
    const filter = tenantFilter(user, {});

    if (isCrossTenant(user) && requireOrganization) {
        filter.organizationId = requiredObjectId(query.organizationId, 'organizationId');
    }

    if (user.role === 'branch_manager' || user.role === 'employee') {
        if (!user.branchId) {
            throw new ForbiddenError('This account is not linked to a branch.');
        }
        filter.branchId = user.branchId;
    }

    if (assignedToEmployee && user.role === 'employee') {
        filter.assignedTo = user.id;
    }

    if (ownerEmployee && user.role === 'employee') {
        filter.ownerEmployeeId = user.id;
    }

    return filter;
}

async function findBranch(organizationId, branchId, { required = false } = {}) {
    if (!branchId) {
        if (required) {
            throw new ValidationError('branchId is required.');
        }
        return null;
    }

    const branch = await Branch.findOne({ _id: branchId, organizationId }).lean();

    if (!branch) {
        throw new ValidationError('branchId does not belong to this organization.');
    }

    if (!branch.isActive) {
        throw new ValidationError('branchId refers to an inactive branch.');
    }

    return branch;
}

async function findAssignableEmployee(organizationId, employeeId, branchId) {
    if (!employeeId) {
        return null;
    }

    const employee = await Employee.findOne({
        _id: employeeId,
        organizationId,
        isActive: true,
        role: { $ne: 'super_admin' }
    }).lean();

    if (!employee) {
        throw new ValidationError('assignedTo must be an active employee in this organization.');
    }

    if (branchId && String(employee.branchId) !== String(branchId)) {
        throw new ValidationError('assignedTo must belong to the selected branch.');
    }

    return employee;
}

async function findScopedDocument(Model, user, id, options = {}) {
    const filter = scopedListFilter(user, {}, {
        ...options,
        // An item id is already opaque; central operators may address it
        // directly, while list endpoints must name a tenant explicitly.
        requireOrganization: false
    });
    filter._id = id;
    const document = await Model.findOne(filter);

    if (!document) {
        throw new NotFoundError(`${options.resourceName || 'Record'} not found.`);
    }

    return document;
}

function assertCanDelete(user) {
    if (!['super_admin', 'org_admin', 'branch_manager'].includes(user.role)) {
        throw new ForbiddenError('You do not have permission to delete this record.');
    }
}

module.exports = {
    organizationForRequest,
    scopedListFilter,
    findBranch,
    findAssignableEmployee,
    findScopedDocument,
    assertCanDelete
};
