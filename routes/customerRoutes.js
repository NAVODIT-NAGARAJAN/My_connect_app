const express = require('express');

const Customer = require('../models/Customer');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const {
    requiredString,
    requiredEmail,
    optionalString,
    requiredObjectId
} = require('../utils/validators');
const { ValidationError, ConflictError, ForbiddenError } = require('../utils/errors');
const { pagination, searchRegex, pageResponse } = require('../utils/crmInput');
const { recordAudit, snapshotChanges } = require('../utils/audit');
const { emitAfterSave } = require('../utils/realtime');
const { publishLater } = require('../services/dashboardMetrics');
const {
    organizationForRequest,
    scopedListFilter,
    findBranch,
    findAssignableEmployee,
    findScopedDocument,
    assertCanDelete
} = require('../utils/crmScope');

const router = express.Router();
router.use(authMiddleware);

function safe(customer) {
    return customer;
}

function applyCustomerFields(customer, body, { creating = false } = {}) {
    if (creating || body.name !== undefined) {
        customer.name = requiredString(body.name, 'name', { max: 200 });
    }
    if (creating || body.phone !== undefined) {
        customer.phone = requiredString(body.phone, 'phone', { max: 32 });
    }
    if (body.email !== undefined) {
        customer.email = body.email ? requiredEmail(body.email, 'email') : undefined;
    }
    for (const field of ['alternatePhone', 'address', 'city', 'state', 'notes']) {
        if (body[field] !== undefined) {
            customer[field] = optionalString(body[field], field, { max: field === 'notes' ? 2000 : 500 });
        }
    }
}

router.post(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const organizationId = organizationForRequest(req.user, req.body.organizationId);
        const branchId = req.user.role === 'branch_manager' || req.user.role === 'employee'
            ? req.user.branchId
            : requiredObjectId(req.body.branchId, 'branchId');

        await findBranch(organizationId, branchId, { required: true });
        const ownerEmployeeId = req.body.ownerEmployeeId
            ? requiredObjectId(req.body.ownerEmployeeId, 'ownerEmployeeId')
            : ['branch_manager', 'employee'].includes(req.user.role)
              ? req.user.id
              : null;
        if (req.user.role === 'employee' && ownerEmployeeId !== req.user.id) {
            throw new ForbiddenError('You cannot assign a customer to another employee.');
        }
        if (ownerEmployeeId) {
            await findAssignableEmployee(organizationId, ownerEmployeeId, branchId);
        }

        const customer = new Customer({
            organizationId,
            branchId,
            ownerEmployeeId
        });
        applyCustomerFields(customer, req.body, { creating: true });

        try {
            await customer.save();
        } catch (error) {
            if (error.code === 11000) {
                throw new ConflictError('A customer with this phone or email already exists in this organization.');
            }
            throw error;
        }
        await recordAudit({
            req,
            organizationId,
            branchId,
            actorId: req.user.id,
            action: 'create',
            resource: 'Customer',
            resourceId: customer._id
        });

        const result = safe(customer);
        emitAfterSave('customer:created', customer, { customer: result });
        publishLater(customer.organizationId);
        res.status(201).json({ message: 'Customer created successfully', customer: result });
    })
);

router.get(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = scopedListFilter(req.user, req.query, { ownerEmployee: true });
        filter.isActive = req.query.isActive === 'false' ? false : true;
        if (req.query.branchId && req.user.role !== 'branch_manager' && req.user.role !== 'employee') {
            filter.branchId = requiredObjectId(req.query.branchId, 'branchId');
        }
        if (req.query.ownerEmployeeId && req.user.role !== 'employee') {
            filter.ownerEmployeeId = requiredObjectId(req.query.ownerEmployeeId, 'ownerEmployeeId');
        }
        if (req.query.isActive === 'true' || req.query.isActive === 'false') {
            filter.isActive = req.query.isActive === 'true';
        }
        const regex = searchRegex(req.query.search);
        if (regex) {
            filter.$or = [{ name: regex }, { phone: regex }, { email: regex }];
        }

        const { page, limit } = pagination(req.query);
        const [customers, total] = await Promise.all([
            Customer.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Customer.countDocuments(filter)
        ]);

        res.json(pageResponse(customers.map(safe), page, limit, total, 'customers'));
    })
);

router.get(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const customer = await findScopedDocument(
            Customer,
            req.user,
            requiredObjectId(req.params.id, 'customer id'),
            { ownerEmployee: true, resourceName: 'Customer' }
        );
        if (req.user.role === 'employee' && String(customer.ownerEmployeeId) !== req.user.id) {
            throw new ForbiddenError('You can only view customers assigned to you.');
        }
        res.json({ customer: safe(customer) });
    })
);

router.patch(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const customer = await findScopedDocument(
            Customer,
            req.user,
            requiredObjectId(req.params.id, 'customer id'),
            { ownerEmployee: true, resourceName: 'Customer' }
        );
        if (req.user.role === 'employee' && String(customer.ownerEmployeeId) !== req.user.id) {
            throw new ForbiddenError('You can only update customers assigned to you.');
        }

        if (req.body.branchId !== undefined) {
            if (req.user.role === 'branch_manager' || req.user.role === 'employee') {
                throw new ForbiddenError('You cannot move a customer to another branch.');
            }
            const branchId = requiredObjectId(req.body.branchId, 'branchId');
            await findBranch(customer.organizationId, branchId, { required: true });
            const ownerForBranch = req.body.ownerEmployeeId !== undefined
                ? (req.body.ownerEmployeeId
                    ? requiredObjectId(req.body.ownerEmployeeId, 'ownerEmployeeId')
                    : null)
                : customer.ownerEmployeeId;
            if (ownerForBranch) {
                await findAssignableEmployee(customer.organizationId, ownerForBranch, branchId);
            }
            customer.branchId = branchId;
        }
        if (req.body.ownerEmployeeId !== undefined) {
            if (req.user.role === 'employee') {
                throw new ForbiddenError('You cannot reassign a customer.');
            }
            const ownerEmployeeId = req.body.ownerEmployeeId
                ? requiredObjectId(req.body.ownerEmployeeId, 'ownerEmployeeId')
                : null;
            if (ownerEmployeeId) {
                await findAssignableEmployee(customer.organizationId, ownerEmployeeId, customer.branchId);
            }
            customer.ownerEmployeeId = ownerEmployeeId;
        }
        if (req.body.isActive !== undefined) {
            if (typeof req.body.isActive !== 'boolean') throw new ValidationError('isActive must be a boolean.');
            customer.isActive = req.body.isActive;
        }
        applyCustomerFields(customer, req.body);

        const before = customer.toObject();
        try {
            await customer.save();
        } catch (error) {
            if (error.code === 11000) throw new ConflictError('A customer with this phone or email already exists in this organization.');
            throw error;
        }
        await recordAudit({
            req,
            organizationId: customer.organizationId,
            branchId: customer.branchId,
            actorId: req.user.id,
            action: 'update',
            resource: 'Customer',
            resourceId: customer._id,
            changes: snapshotChanges(before, customer, ['name', 'email', 'phone', 'branchId', 'ownerEmployeeId', 'isActive'])
        });
        const result = safe(customer);
        emitAfterSave('customer:updated', customer, { customer: result });
        publishLater(customer.organizationId);
        res.json({ message: 'Customer updated successfully', customer: result });
    })
);

router.delete(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        assertCanDelete(req.user);
        const customer = await findScopedDocument(Customer, req.user, requiredObjectId(req.params.id, 'customer id'), { resourceName: 'Customer' });
        customer.isActive = false;
        await customer.save();
        await recordAudit({
            req,
            organizationId: customer.organizationId,
            branchId: customer.branchId,
            actorId: req.user.id,
            action: 'deactivate',
            resource: 'Customer',
            resourceId: customer._id
        });
        const result = safe(customer);
        emitAfterSave('customer:updated', customer, { customer: result });
        publishLater(customer.organizationId);
        res.json({ message: 'Customer deactivated successfully', customer: result });
    })
);

module.exports = router;
