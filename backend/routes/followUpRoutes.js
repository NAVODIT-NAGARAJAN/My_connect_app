const express = require('express');

const FollowUp = require('../models/FollowUp');
const Lead = require('../models/Lead');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { requiredString, requiredEnum, requiredObjectId, optionalString } = require('../utils/validators');
const { ValidationError, ForbiddenError } = require('../utils/errors');
const { pagination, requiredDate, optionalDate, pageResponse } = require('../utils/crmInput');
const { scopedListFilter, findAssignableEmployee, findScopedDocument } = require('../utils/crmScope');
const { recordAudit, snapshotChanges } = require('../utils/audit');
const { emitAfterSave } = require('../utils/realtime');
const { publishLater } = require('../services/dashboardMetrics');

const router = express.Router();
router.use(authMiddleware);

const { CHANNEL_VALUES, STATUS_VALUES } = FollowUp;

async function findLeadForFollowUp(user, leadId) {
    const lead = await findScopedDocument(Lead, user, leadId, {
        assignedToEmployee: true,
        resourceName: 'Lead'
    });
    if (!lead.isActive) throw new ValidationError('leadId must refer to an active lead.');
    return lead.toObject();
}

function applyFollowUpFields(followUp, body, { creating = false } = {}) {
    if (creating || body.scheduledAt !== undefined) followUp.scheduledAt = requiredDate(body.scheduledAt, 'scheduledAt');
    if (creating || body.channel !== undefined) followUp.channel = requiredEnum(body.channel, 'channel', CHANNEL_VALUES);
    if (creating || body.subject !== undefined) followUp.subject = requiredString(body.subject, 'subject', { max: 200 });
    if (body.status !== undefined) followUp.status = requiredEnum(body.status, 'status', STATUS_VALUES);
    if (body.notes !== undefined) followUp.notes = optionalString(body.notes, 'notes', { max: 2000 });
    if (body.outcome !== undefined) followUp.outcome = optionalString(body.outcome, 'outcome', { max: 1000 });
    if (followUp.status === 'completed' && !followUp.completedAt) followUp.completedAt = new Date();
    if (followUp.status !== 'completed') followUp.completedAt = null;
    if (['completed', 'cancelled'].includes(followUp.status) && !followUp.outcome) {
        throw new ValidationError(`outcome is required when status is ${followUp.status}.`);
    }
}

router.post(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const leadId = requiredObjectId(req.body.leadId, 'leadId');
        const lead = await findLeadForFollowUp(req.user, leadId);
        if (!lead.isActive) throw new ValidationError('Cannot schedule a follow-up for an inactive lead.');

        let assignedTo = ['branch_manager', 'employee'].includes(req.user.role)
            ? req.user.id
            : null;
        if (req.body.assignedTo !== undefined) assignedTo = requiredObjectId(req.body.assignedTo, 'assignedTo');
        if (!assignedTo) throw new ValidationError('assignedTo is required for this account.');
        if (req.user.role === 'employee' && assignedTo !== req.user.id) {
            throw new ForbiddenError('You cannot assign a follow-up to another employee.');
        }
        await findAssignableEmployee(lead.organizationId, assignedTo, lead.branchId);

        const followUp = new FollowUp({
            organizationId: lead.organizationId,
            branchId: lead.branchId,
            leadId: lead._id,
            customerId: lead.customerId,
            assignedTo,
            createdBy: req.user.id
        });
        applyFollowUpFields(followUp, req.body, { creating: true });
        await followUp.save();
        await recordAudit({
            req,
            organizationId: followUp.organizationId,
            branchId: followUp.branchId,
            actorId: req.user.id,
            action: 'create',
            resource: 'FollowUp',
            resourceId: followUp._id
        });
        emitAfterSave('followup:created', followUp, { followUp });
        publishLater(followUp.organizationId);
        res.status(201).json({ message: 'Follow-up scheduled successfully', followUp });
    })
);

router.get(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = scopedListFilter(req.user, req.query, { assignedToEmployee: true });
        if (req.query.branchId && req.user.role !== 'branch_manager' && req.user.role !== 'employee') filter.branchId = requiredObjectId(req.query.branchId, 'branchId');
        if (req.query.assignedTo && req.user.role !== 'employee') filter.assignedTo = requiredObjectId(req.query.assignedTo, 'assignedTo');
        if (req.query.leadId) filter.leadId = requiredObjectId(req.query.leadId, 'leadId');
        if (req.query.status) filter.status = requiredEnum(req.query.status, 'status', STATUS_VALUES);
        if (req.query.channel) filter.channel = requiredEnum(req.query.channel, 'channel', CHANNEL_VALUES);
        if (req.query.from || req.query.to) {
            filter.scheduledAt = {};
            if (req.query.from) filter.scheduledAt.$gte = optionalDate(req.query.from, 'from');
            if (req.query.to) filter.scheduledAt.$lte = optionalDate(req.query.to, 'to');
        }
        const { page, limit } = pagination(req.query);
        const [followUps, total] = await Promise.all([
            FollowUp.find(filter).sort({ scheduledAt: 1 }).skip((page - 1) * limit).limit(limit).lean(),
            FollowUp.countDocuments(filter)
        ]);
        res.json(pageResponse(followUps, page, limit, total, 'followUps'));
    })
);

router.get(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const followUp = await findScopedDocument(FollowUp, req.user, requiredObjectId(req.params.id, 'follow-up id'), { assignedToEmployee: true, resourceName: 'Follow-up' });
        res.json({ followUp });
    })
);

router.patch(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const followUp = await findScopedDocument(FollowUp, req.user, requiredObjectId(req.params.id, 'follow-up id'), { assignedToEmployee: true, resourceName: 'Follow-up' });
        if (req.user.role === 'employee' && String(followUp.assignedTo) !== req.user.id) throw new ForbiddenError('You can only update follow-ups assigned to you.');
        if (req.body.assignedTo !== undefined) {
            if (req.user.role === 'employee') throw new ForbiddenError('You cannot reassign a follow-up.');
            const assignedTo = requiredObjectId(req.body.assignedTo, 'assignedTo');
            await findAssignableEmployee(followUp.organizationId, assignedTo, followUp.branchId);
            followUp.assignedTo = assignedTo;
        }
        const before = followUp.toObject();
        applyFollowUpFields(followUp, req.body);
        await followUp.save();
        await recordAudit({
            req,
            organizationId: followUp.organizationId,
            branchId: followUp.branchId,
            actorId: req.user.id,
            action: followUp.status === 'completed' ? 'complete' : 'update',
            resource: 'FollowUp',
            resourceId: followUp._id,
            changes: snapshotChanges(before, followUp, ['scheduledAt', 'channel', 'status', 'assignedTo', 'completedAt', 'outcome'])
        });
        emitAfterSave(followUp.status === 'completed' ? 'followup:completed' : 'followup:updated', followUp, { followUp });
        publishLater(followUp.organizationId);
        res.json({ message: 'Follow-up updated successfully', followUp });
    })
);

router.delete(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        const followUp = await findScopedDocument(FollowUp, req.user, requiredObjectId(req.params.id, 'follow-up id'), { resourceName: 'Follow-up' });
        followUp.status = 'cancelled';
        followUp.outcome = optionalString(
            (req.body && req.body.outcome) || 'Cancelled by an authorized user.',
            'outcome',
            { max: 1000 }
        );
        await followUp.save();
        await recordAudit({
            req,
            organizationId: followUp.organizationId,
            branchId: followUp.branchId,
            actorId: req.user.id,
            action: 'cancel',
            resource: 'FollowUp',
            resourceId: followUp._id
        });
        emitAfterSave('followup:updated', followUp, { followUp });
        publishLater(followUp.organizationId);
        res.json({ message: 'Follow-up cancelled successfully', followUp });
    })
);

module.exports = router;
