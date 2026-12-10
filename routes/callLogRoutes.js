const express = require('express');

const CallLog = require('../models/CallLog');
const TelephonyConfig = require('../models/TelephonyConfig');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { ValidationError, NotFoundError, ForbiddenError } = require('../utils/errors');
const { requiredObjectId, requiredString, requiredEnum, optionalString } = require('../utils/validators');
const { pagination, searchRegex, optionalDate, pageResponse } = require('../utils/crmInput');
const { scopedListFilter, organizationForRequest } = require('../utils/crmScope');
const { recordAudit } = require('../utils/audit');
const { emitCallEvent } = require('../utils/realtime');
const { publishLater } = require('../services/dashboardMetrics');
const { getConfig } = require('../config/env');
const { recordingMeta, deliverRecording, recordAccess } = require('../utils/recording');

const router = express.Router();
router.use(authMiddleware);

function safe(callLog) {
    return callLog.toSafeObject();
}

function callFilterForUser(user, query = {}) {
    const filter = scopedListFilter(user, query);
    if (user.role === 'employee') filter.employeeId = user.id;
    if (query.branchId && !['branch_manager', 'employee'].includes(user.role)) {
        filter.branchId = requiredObjectId(query.branchId, 'branchId');
    }
    if (query.employeeId && user.role !== 'employee') {
        filter.employeeId = requiredObjectId(query.employeeId, 'employeeId');
    }
    return filter;
}

function applyStatus(callLog, status) {
    if (status === undefined) return;
    const normalized = requiredEnum(status, 'status', CallLog.STATUS_VALUES);
    if (callLog.status !== normalized) {
        callLog.statusHistory.push({ status: normalized, at: new Date() });
        callLog.status = normalized;
    }
    if (normalized === 'answered' && !callLog.answeredAt) callLog.answeredAt = new Date();
    if (['completed', 'missed', 'busy', 'failed', 'cancelled'].includes(normalized) && !callLog.endedAt) {
        callLog.endedAt = new Date();
    }
}

router.get(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = callFilterForUser(req.user, req.query);
        if (req.query.direction) filter.direction = requiredEnum(req.query.direction, 'direction', CallLog.DIRECTION_VALUES);
        if (req.query.status) filter.status = requiredEnum(req.query.status, 'status', CallLog.STATUS_VALUES);
        if (req.query.customerId) filter.customerId = requiredObjectId(req.query.customerId, 'customerId');
        if (req.query.leadId) filter.leadId = requiredObjectId(req.query.leadId, 'leadId');
        const regex = searchRegex(req.query.search);
        if (regex) filter.$or = [{ fromNumber: regex }, { toNumber: regex }, { providerCallId: regex }];
        if (req.query.from || req.query.to) {
            filter.createdAt = {};
            if (req.query.from) filter.createdAt.$gte = optionalDate(req.query.from, 'from');
            if (req.query.to) filter.createdAt.$lte = optionalDate(req.query.to, 'to');
        }
        const { page, limit } = pagination(req.query);
        const [logs, total] = await Promise.all([
            CallLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
            CallLog.countDocuments(filter)
        ]);
        res.json(pageResponse(logs.map(safe), page, limit, total, 'callLogs'));
    })
);

router.get(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = callFilterForUser(req.user, req.query);
        filter._id = requiredObjectId(req.params.id, 'call log id');
        const callLog = await CallLog.findOne(filter);
        if (!callLog) throw new NotFoundError('Call log not found.');
        res.json({ callLog: safe(callLog) });
    })
);

// Recording metadata only. Never includes providerUrl or storageKey, so a
// client cannot bypass the audited, tenant-scoped download below.
router.get(
    '/:id/recording/meta',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = callFilterForUser(req.user, req.query);
        filter._id = requiredObjectId(req.params.id, 'call log id');
        const callLog = await CallLog.findOne(filter);
        if (!callLog) throw new NotFoundError('Call log not found.');
        res.json({ recording: recordingMeta(callLog) });
    })
);

// Streams the recording bytes for a call the caller may already see (tenant,
// branch and, for employees, ownership are all enforced by callFilterForUser).
// Storage is keyed by server-side organization/call IDs; the stored provider
// URL is never returned to the client.
router.get(
    '/:id/recording',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = callFilterForUser(req.user, req.query);
        filter._id = requiredObjectId(req.params.id, 'call log id');
        const callLog = await CallLog.findOne(filter);
        if (!callLog) throw new NotFoundError('Call log not found.');

        const delivered = await deliverRecording({ config: getConfig(), callLog });
        if (delivered.kind === 'unavailable') throw new NotFoundError('Recording is not available for this call.');

        await recordAccess({ req, callLog, actorId: req.user.id });

        res.setHeader('Content-Type', delivered.contentType || 'audio/mpeg');
        if (delivered.bytes) res.setHeader('Content-Length', delivered.bytes);
        res.setHeader('Cache-Control', 'private, no-store');
        return res.send(delivered.body);
    })
);

// Manual lifecycle writes are restricted to administrators. Provider webhooks
// remain the normal source of call state transitions.
router.post(
    '/',
    allowRoles('super_admin', 'org_admin'),
    asyncHandler(async (req, res) => {
        const organizationId = organizationForRequest(req.user, req.body.organizationId);
        const provider = requiredString(req.body.provider, 'provider', { max: 32 });
        const providerCallId = requiredString(req.body.providerCallId, 'providerCallId', { max: 256 });
        const config = await TelephonyConfig.findOne({ organizationId }).lean();
        if (!config) throw new ForbiddenError('No telephony config for this organization.');

        const callLog = new CallLog({
            organizationId,
            provider,
            providerCallId,
            idempotencyKey: optionalString(req.body.idempotencyKey, 'idempotencyKey', { max: 256 }),
            direction: requiredEnum(req.body.direction, 'direction', CallLog.DIRECTION_VALUES),
            fromNumber: optionalString(req.body.fromNumber, 'fromNumber', { max: 32 }),
            toNumber: optionalString(req.body.toNumber, 'toNumber', { max: 32 })
        });
        applyStatus(callLog, req.body.status || 'initiated');
        await callLog.save();
        await recordAudit({ req, organizationId, actorId: req.user.id, action: 'create', resource: 'CallLog', resourceId: callLog._id });
        emitCallEvent(callLog);
        publishLater(callLog.organizationId);
        res.status(201).json({ callLog: safe(callLog) });
    })
);

router.put(
    '/:id',
    allowRoles('super_admin', 'org_admin'),
    asyncHandler(async (req, res) => {
        const filter = callFilterForUser(req.user, req.query);
        filter._id = requiredObjectId(req.params.id, 'call log id');
        const callLog = await CallLog.findOne(filter);
        if (!callLog) throw new NotFoundError('Call log not found.');
        applyStatus(callLog, req.body.status);
        if (req.body.startedAt !== undefined) callLog.startedAt = new Date(req.body.startedAt);
        if (req.body.answeredAt !== undefined) callLog.answeredAt = new Date(req.body.answeredAt);
        if (req.body.endedAt !== undefined) callLog.endedAt = new Date(req.body.endedAt);
        if (req.body.durationSeconds !== undefined) callLog.durationSeconds = Number(req.body.durationSeconds);
        if (req.body.fromNumber !== undefined) callLog.fromNumber = optionalString(req.body.fromNumber, 'fromNumber', { max: 32 });
        if (req.body.toNumber !== undefined) callLog.toNumber = optionalString(req.body.toNumber, 'toNumber', { max: 32 });
        await callLog.save();
        await recordAudit({ req, organizationId: callLog.organizationId, branchId: callLog.branchId, actorId: req.user.id, action: 'update', resource: 'CallLog', resourceId: callLog._id });
        emitCallEvent(callLog);
        publishLater(callLog.organizationId);
        res.json({ callLog: safe(callLog) });
    })
);

module.exports = router;
