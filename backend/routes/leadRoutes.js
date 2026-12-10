const express = require('express');

const Lead = require('../models/Lead');
const Customer = require('../models/Customer');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { requiredString, optionalString, requiredEnum, requiredObjectId } = require('../utils/validators');
const { ValidationError, ForbiddenError } = require('../utils/errors');
const { recordAudit, snapshotChanges } = require('../utils/audit');
const { pagination, searchRegex, optionalDate, optionalNumber, pageResponse } = require('../utils/crmInput');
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

const { STATUS_VALUES, PRIORITY_VALUES, SOURCE_VALUES } = Lead;

function safe(lead) {
    return lead;
}

async function findCustomer(organizationId, customerId, branchId) {
    const customer = await Customer.findOne({ _id: customerId, organizationId, isActive: true }).lean();
    if (!customer) throw new ValidationError('customerId must refer to an active customer in this organization.');
    if (branchId && String(customer.branchId) !== String(branchId)) {
        throw new ValidationError('customerId must belong to the selected branch.');
    }
    return customer;
}

function applyLeadFields(lead, body, { creating = false } = {}) {
    if (creating || body.title !== undefined) lead.title = requiredString(body.title, 'title', { max: 200 });
    for (const field of ['description', 'lostReason']) {
        if (body[field] !== undefined) lead[field] = optionalString(body[field], field, { max: field === 'lostReason' ? 500 : 2000 });
    }
    if (body.status !== undefined) lead.status = requiredEnum(body.status, 'status', STATUS_VALUES);
    if (body.priority !== undefined) lead.priority = requiredEnum(body.priority, 'priority', PRIORITY_VALUES);
    if (body.source !== undefined) lead.source = requiredEnum(body.source, 'source', SOURCE_VALUES);
    if (body.expectedValue !== undefined) lead.expectedValue = optionalNumber(body.expectedValue, 'expectedValue');
    if (body.expectedCloseDate !== undefined) lead.expectedCloseDate = optionalDate(body.expectedCloseDate, 'expectedCloseDate');
    if (lead.status === 'lost' && !lead.lostReason) {
        throw new ValidationError('lostReason is required when status is lost.');
    }
    if (lead.status !== 'lost') lead.lostReason = undefined;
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
        const customerId = requiredObjectId(req.body.customerId, 'customerId');
        await findCustomer(organizationId, customerId, branchId);

        let assignedTo = ['branch_manager', 'employee'].includes(req.user.role)
            ? req.user.id
            : null;
        if (req.body.assignedTo !== undefined) {
            assignedTo = requiredObjectId(req.body.assignedTo, 'assignedTo');
        }
        if (req.user.role === 'employee' && assignedTo !== req.user.id) {
            throw new ForbiddenError('You cannot assign a lead to another employee.');
        }
        if (assignedTo) {
            await findAssignableEmployee(organizationId, assignedTo, branchId);
        }

        const lead = new Lead({ organizationId, branchId, customerId, assignedTo, createdBy: req.user.id });
        if (assignedTo) {
            lead.assignmentHistory = [{ employeeId: assignedTo, assignedBy: req.user.id }];
        }
        applyLeadFields(lead, req.body, { creating: true });
        await lead.save();
        await recordAudit({
            req,
            organizationId,
            branchId,
            actorId: req.user.id,
            action: 'create',
            resource: 'Lead',
            resourceId: lead._id
        });
        const result = safe(lead);
        emitAfterSave('lead:created', lead, { lead: result });
        publishLater(lead.organizationId);
        res.status(201).json({ message: 'Lead created successfully', lead: result });
    })
);

router.get(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = scopedListFilter(req.user, req.query, { assignedToEmployee: true });
        filter.isActive = req.query.isActive === 'false' ? false : true;
        if (req.query.branchId && req.user.role !== 'branch_manager' && req.user.role !== 'employee') filter.branchId = requiredObjectId(req.query.branchId, 'branchId');
        if (req.query.assignedTo && req.user.role !== 'employee') filter.assignedTo = requiredObjectId(req.query.assignedTo, 'assignedTo');
        if (req.query.customerId) filter.customerId = requiredObjectId(req.query.customerId, 'customerId');
        if (req.query.status) filter.status = requiredEnum(req.query.status, 'status', STATUS_VALUES);
        if (req.query.priority) filter.priority = requiredEnum(req.query.priority, 'priority', PRIORITY_VALUES);
        if (req.query.source) filter.source = requiredEnum(req.query.source, 'source', SOURCE_VALUES);
        const regex = searchRegex(req.query.search);
        if (regex) filter.$or = [{ title: regex }, { description: regex }];

        const { page, limit } = pagination(req.query);
        const [leads, total] = await Promise.all([
            Lead.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Lead.countDocuments(filter)
        ]);
        res.json(pageResponse(leads.map(safe), page, limit, total, 'leads'));
    })
);

router.get(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const lead = await findScopedDocument(Lead, req.user, requiredObjectId(req.params.id, 'lead id'), { assignedToEmployee: true, resourceName: 'Lead' });
        res.json({ lead: safe(lead) });
    })
);

router.patch(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const lead = await findScopedDocument(Lead, req.user, requiredObjectId(req.params.id, 'lead id'), { assignedToEmployee: true, resourceName: 'Lead' });
        if (req.user.role === 'employee' && String(lead.assignedTo) !== req.user.id) throw new ForbiddenError('You can only update leads assigned to you.');

        if (req.body.branchId !== undefined) {
            if (req.user.role === 'branch_manager' || req.user.role === 'employee') throw new ForbiddenError('You cannot move a lead to another branch.');
            const branchId = requiredObjectId(req.body.branchId, 'branchId');
            await findBranch(lead.organizationId, branchId, { required: true });
            await findCustomer(lead.organizationId, lead.customerId, branchId);
            const assigneeForBranch = req.body.assignedTo !== undefined
                ? (req.body.assignedTo ? requiredObjectId(req.body.assignedTo, 'assignedTo') : null)
                : lead.assignedTo;
            if (assigneeForBranch) {
                await findAssignableEmployee(lead.organizationId, assigneeForBranch, branchId);
            }
            lead.branchId = branchId;
        }
        if (req.body.customerId !== undefined) {
            const customerId = requiredObjectId(req.body.customerId, 'customerId');
            await findCustomer(lead.organizationId, customerId, lead.branchId);
            lead.customerId = customerId;
        }
        if (req.body.assignedTo !== undefined) {
            if (req.user.role === 'employee') throw new ForbiddenError('You cannot reassign a lead.');
            const assignedTo = req.body.assignedTo
                ? requiredObjectId(req.body.assignedTo, 'assignedTo')
                : null;
            if (assignedTo) {
                await findAssignableEmployee(lead.organizationId, assignedTo, lead.branchId);
            }
            if (String(lead.assignedTo) !== String(assignedTo)) {
                if (assignedTo) {
                    lead.assignmentHistory.push({ employeeId: assignedTo, assignedBy: req.user.id });
                }
                lead.assignedTo = assignedTo;
            }
        }
        if (req.body.isActive !== undefined) {
            if (typeof req.body.isActive !== 'boolean') throw new ValidationError('isActive must be a boolean.');
            lead.isActive = req.body.isActive;
        }
        const before = lead.toObject();
        applyLeadFields(lead, req.body);
        await lead.save();
        await recordAudit({
            req,
            organizationId: lead.organizationId,
            branchId: lead.branchId,
            actorId: req.user.id,
            action: 'update',
            resource: 'Lead',
            resourceId: lead._id,
            changes: snapshotChanges(before, lead, ['title', 'status', 'priority', 'source', 'assignedTo', 'branchId', 'customerId', 'isActive'])
        });
        const result = safe(lead);
        emitAfterSave('lead:updated', lead, { lead: result });
        publishLater(lead.organizationId);
        res.json({ message: 'Lead updated successfully', lead: result });
    })
);

router.post(
    '/:id/assign',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        const lead = await findScopedDocument(Lead, req.user, requiredObjectId(req.params.id, 'lead id'), { resourceName: 'Lead' });
        const assignedTo = req.body.assignedTo
            ? requiredObjectId(req.body.assignedTo, 'assignedTo')
            : null;
        if (assignedTo) {
            await findAssignableEmployee(lead.organizationId, assignedTo, lead.branchId);
        }
        if (String(lead.assignedTo) !== String(assignedTo)) {
            if (assignedTo) {
                lead.assignmentHistory.push({ employeeId: assignedTo, assignedBy: req.user.id });
            }
            lead.assignedTo = assignedTo;
        }
        await lead.save();
        await recordAudit({
            req,
            organizationId: lead.organizationId,
            branchId: lead.branchId,
            actorId: req.user.id,
            action: 'assign',
            resource: 'Lead',
            resourceId: lead._id,
            changes: { assignedTo }
        });
        const result = safe(lead);
        emitAfterSave('lead:assigned', lead, { lead: result });
        publishLater(lead.organizationId);
        res.json({ message: 'Lead assigned successfully', lead: result });
    })
);

router.delete(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        assertCanDelete(req.user);
        const lead = await findScopedDocument(Lead, req.user, requiredObjectId(req.params.id, 'lead id'), { resourceName: 'Lead' });
        lead.isActive = false;
        await lead.save();
        await recordAudit({
            req,
            organizationId: lead.organizationId,
            branchId: lead.branchId,
            actorId: req.user.id,
            action: 'deactivate',
            resource: 'Lead',
            resourceId: lead._id
        });
        res.json({ message: 'Lead deactivated successfully', lead: safe(lead) });
    })
);

module.exports = router;
