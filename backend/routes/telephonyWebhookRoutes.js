const express = require('express');
const { emitCallEvent } = require('../utils/realtime');
const { publishLater } = require('../services/dashboardMetrics');
const crypto = require('crypto');

const CallLog = require('../models/CallLog');
const TelephonyConfig = require('../models/TelephonyConfig');
const Customer = require('../models/Customer');
const { ValidationError, ForbiddenError } = require('../utils/errors');
const { verifyWebhookSignature, decrypt } = require('../utils/crypto');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { ingestProviderRecording } = require('../utils/recording');
const { getConfig } = require('../config/env');

const router = express.Router();

// The raw provider payload is kept for debugging, but it is untrusted and
// unbounded in shape, so only a size-capped copy is ever persisted.
const MAX_RAW_BYTES = 8 * 1024;

function boundedRaw(body) {
    try {
        const serialized = JSON.stringify(body);
        if (typeof serialized !== 'string' || serialized.length > MAX_RAW_BYTES) return null;
        return JSON.parse(serialized);
    } catch (_) {
        return null;
    }
}

// Webhook receiver for telephony providers. Providers POST events here.
// We respond quickly (providers retry on failure) and process idempotently.

// Ingestion is best-effort: the webhook must never fail because a provider
// recording is slow or missing. A later completed-event delivery retries.
function scheduleIngest(callLog, telephonyConfig) {
    if (!callLog || !callLog.recording || !callLog.recording.providerUrl || callLog.recording.storageKey) {
        return;
    }
    let credentials = null;
    if (telephonyConfig && telephonyConfig.credentials) {
        try {
            credentials = JSON.parse(decrypt(telephonyConfig.credentials) || '{}');
        } catch (error) {
            credentials = null;
        }
    }
    ingestProviderRecording({ config: getConfig(), callLog, credentials })
        .then((stored) => {
            if (stored) logger.info('Provider recording copied to storage', { callLogId: String(callLog._id) });
        })
        .catch((error) => {
            logger.error('Provider recording ingestion failed', { callLogId: String(callLog._id), message: error.message });
        });
}

function recordingUrlFrom(body) {
    if (!body) return null;
    const value = body.RecordingUrl || body.recordingUrl || body.RecordingURL;
    return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function recordingSecondsFrom(body) {
    if (!body) return null;
    const parsed = Number(body.RecordingDuration || body.recordingDurationSeconds);
    return Number.isFinite(parsed) ? parsed : null;
}

function toSafeObject(doc) {
    return {
        id: String(doc._id),
        organizationId: String(doc.organizationId),
        provider: doc.provider,
        direction: doc.direction,
        status: doc.status,
        fromNumber: doc.fromNumber,
        toNumber: doc.toNumber,
        employeeId: doc.employeeId ? String(doc.employeeId) : null,
        customerId: doc.customerId ? String(doc.customerId) : null,
        leadId: doc.leadId ? String(doc.leadId) : null,
        startedAt: doc.startedAt,
        answeredAt: doc.answeredAt,
        endedAt: doc.endedAt,
        durationSeconds: doc.durationSeconds,
        statusHistory: doc.statusHistory,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt
    };
}

// POST /api/telephony/webhooks/:organizationId/:provider
// Accepts provider webhook payloads. Verifies signature when a webhook
// secret is configured on the organization telephony config.
// Processes events idempotently keyed on providerCallId / idempotencyKey.
router.post(
    '/:organizationId/:provider',
    asyncHandler(async (req, res) => {
        const organizationId = req.params.organizationId;
        const provider = req.params.provider;

        if (!/^[a-fA-F0-9]{24}$/.test(organizationId)) {
            throw new ValidationError('organizationId must be a valid identifier.');
        }

        const config = await TelephonyConfig.findOne({ organizationId }).lean();
        if (!config) {
            throw new ValidationError('No telephony configuration for this organization.');
        }

        // Verify webhook signature when a secret is configured.
        // Signature may arrive via headers or be omitted during development
        // setup; both paths are logged so misconfiguration is visible.
        const signature = req.headers['x-webhook-signature'] || req.headers['x-signature'];
        const webhookSecret = config.webhookSecret ? decrypt(config.webhookSecret) : null;
        if (config.webhookSecret && !webhookSecret) {
            throw new ForbiddenError('Webhook verification is unavailable.');
        }
        if (webhookSecret) {
            if (!signature) {
                throw new ForbiddenError('Missing webhook signature.');
            }
            const rawBody = req.rawBody || JSON.stringify(req.body);
            const valid = verifyWebhookSignature(rawBody, webhookSecret, signature);
            if (!valid) {
                throw new ForbiddenError('Invalid webhook signature.');
            }
        }

        const body = req.body || {};

        // Extract normalized fields from the provider payload. Adapters for
        // specific providers normalize their fields before reaching here,
        // but the webhook handler accepts a generic shape:
        // { callSid/providerCallId, status, direction, from, to, startTime, ... }
        const providerCallId = body.callSid || body.providerCallId || body.CallSid;
        const direction = body.direction === 'inbound' ? 'incoming' : (body.direction === 'outbound' ? 'outgoing' : body.direction);
        const status = body.status || body.CallStatus || 'initiated';
        const fromNumber = body.from || body.From || body.fromNumber;
        const toNumber = body.to || body.To || body.toNumber;

        if (!providerCallId || !direction || !['incoming', 'outgoing'].includes(direction)) {
            throw new ValidationError('Webhook payload must include providerCallId and direction (incoming/outgoing).');
        }

        const allowedStatuses = ['initiated', 'ringing', 'answered', 'completed', 'missed', 'busy', 'failed', 'cancelled'];
        const normalizedStatus = allowedStatuses.includes(String(status).toLowerCase())
            ? String(status).toLowerCase()
            : 'initiated';

        const idempotencyKey = providerCallId + ':' + normalizedStatus;

        // Idempotency: if a call log already exists for this providerCallId,
        // update status history and timestamps rather than creating a dup.
        let existing = await CallLog.findOne({
            organizationId,
            providerCallId
        });

        if (existing) {
            // Record this status transition if it's new. A repeated delivery of
            // a status already recorded changes nothing, so it emits nothing.
            const alreadyHasStatus = existing.statusHistory.some(
                (h) => String(h.status) === normalizedStatus
            );
            if (!alreadyHasStatus) {
                existing.statusHistory.push({ status: normalizedStatus, at: new Date() });
            }
            const statusChanged = existing.status !== normalizedStatus;
            existing.status = normalizedStatus;
            if (body.endedAt || body.endTime) {
                existing.endedAt = new Date(body.endedAt || body.endTime);
                existing.durationSeconds = body.durationSeconds || (existing.endedAt - existing.startedAt) / 1000 || 0;
            }
            if (normalizedStatus === 'answered' && !existing.answeredAt) {
                existing.answeredAt = new Date();
            }
            if (body.startedAt || body.startTime) {
                if (!existing.startedAt) existing.startedAt = new Date(body.startedAt || body.startTime);
            }
            if (fromNumber) existing.fromNumber = fromNumber;
            if (toNumber) existing.toNumber = toNumber;
            // Keep the provider locator private; it is ingested server-side
            // and never returned by the API.
            const recordingUrl = recordingUrlFrom(body);
            if (recordingUrl) {
                existing.recording = existing.recording || {};
                existing.recording.providerUrl = recordingUrl;
                if (body.RecordingDuration) {
                    const parsed = Number(body.RecordingDuration);
                    if (Number.isFinite(parsed)) existing.recording.durationSeconds = parsed;
                }
            }
            existing.raw = boundedRaw(body);
            await existing.save();
            emitCallEvent(existing, { transitioned: statusChanged });
            publishLater(existing.organizationId);
            if (normalizedStatus === 'completed') scheduleIngest(existing, config);
            logger.info('Webhook processed (existing call updated)', { providerCallId, status: normalizedStatus, statusChanged });
            return res.json({ status: 'updated', call: toSafeObject(existing) });
        }

        // New call log
        const recordingUrl = recordingUrlFrom(body);
        const recordingSeconds = recordingSecondsFrom(body);
        const callLog = new CallLog({
            organizationId,
            provider,
            providerCallId,
            idempotencyKey,
            direction,
            status: normalizedStatus,
            fromNumber,
            toNumber,
            startedAt: body.startedAt || body.startTime ? new Date(body.startedAt || body.startTime) : new Date(),
            answeredAt: normalizedStatus === 'answered' ? new Date() : null,
            ...(recordingUrl ? { recording: { providerUrl: recordingUrl, durationSeconds: recordingSeconds } } : {}),
            statusHistory: [{ status: normalizedStatus, at: new Date() }],
            raw: boundedRaw(body)
        });

        // Associate with a customer by phone if available.
        if (fromNumber) {
            const customer = await Customer.findOne({
                organizationId,
                phone: fromNumber,
                isActive: true
            }).lean();
            if (customer) {
                callLog.customerId = customer._id;
                callLog.branchId = customer.branchId;
            }
        }

        await callLog.save();
        emitCallEvent(callLog);
        publishLater(callLog.organizationId);
        if (normalizedStatus === 'completed') scheduleIngest(callLog, config);
        logger.info('Webhook processed (new call log created)', { providerCallId, status: normalizedStatus });
        res.status(201).json({ status: 'created', call: toSafeObject(callLog) });
    })
);

// POST /api/telephony/webhooks/:organizationId/twilio/incoming
// TwiML endpoint for inbound calls. Returns XML instructions.
router.post(
    '/:organizationId/twilio/incoming',
    asyncHandler(async (req, res) => {
        const organizationId = req.params.organizationId;
        if (!/^[a-fA-F0-9]{24}$/.test(organizationId)) {
            throw new ValidationError('organizationId must be a valid identifier.');
        }

        const config = await TelephonyConfig.findOne({ organizationId }).lean();
        if (!config) {
            throw new ValidationError('No telephony configuration for this organization.');
        }

        // Twilio signs the raw request with the configured webhook secret.
        // When a secret is stored, an unsigned or wrongly signed request is
        // rejected before any call record is written.
        const webhookSecret = config.webhookSecret ? decrypt(config.webhookSecret) : null;
        if (config.webhookSecret && !webhookSecret) {
            throw new ForbiddenError('Webhook verification is unavailable.');
        }
        if (webhookSecret) {
            const signature = req.headers['x-webhook-signature'] || req.headers['x-signature'];
            if (!signature) {
                throw new ForbiddenError('Missing webhook signature.');
            }
            const rawBody = req.rawBody || JSON.stringify(req.body);
            if (!verifyWebhookSignature(rawBody, webhookSecret, signature)) {
                throw new ForbiddenError('Invalid webhook signature.');
            }
        }

        // Extract Twilio-specific fields
        const callSid = req.body.CallSid;
        const from = req.body.From;
        const to = req.body.To;
        const callStatus = req.body.CallStatus || 'ringing';

        if (!callSid) {
            throw new ValidationError('CallSid is required for Twilio webhook.');
        }

        const direction = 'incoming';
        const allowedStatuses = ['initiated', 'ringing', 'answered', 'completed', 'missed', 'busy', 'failed', 'cancelled'];
        const normalizedStatus = allowedStatuses.includes(String(callStatus).toLowerCase())
            ? String(callStatus).toLowerCase()
            : 'initiated';

        const idempotencyKey = callSid + ':' + normalizedStatus;

        let existing = await CallLog.findOne({ organizationId, providerCallId: callSid });
        if (existing) {
            const alreadyHasStatus = existing.statusHistory.some(h => String(h.status) === normalizedStatus);
            if (!alreadyHasStatus) {
                existing.statusHistory.push({ status: normalizedStatus, at: new Date() });
            }
            const statusChanged = existing.status !== normalizedStatus;
            existing.status = normalizedStatus;
            const recordingUrl = recordingUrlFrom(req.body);
            if (recordingUrl) {
                existing.recording = existing.recording || {};
                existing.recording.providerUrl = recordingUrl;
                if (req.body.RecordingDuration) {
                    const parsed = Number(req.body.RecordingDuration);
                    if (Number.isFinite(parsed)) existing.recording.durationSeconds = parsed;
                }
            }
            existing.raw = boundedRaw(req.body);
            await existing.save();
            emitCallEvent(existing, { transitioned: statusChanged });
            publishLater(existing.organizationId);
            if (normalizedStatus === 'completed') scheduleIngest(existing, config);
            // Return TwiML
            res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thank you for calling.</Say><Hangup/></Response>');
            return;
        }

        const callLog = new CallLog({
            organizationId,
            provider: 'twilio',
            providerCallId: callSid,
            idempotencyKey,
            direction,
            status: normalizedStatus,
            fromNumber: from,
            toNumber: to,
            startedAt: new Date(),
            ...(recordingUrlFrom(req.body) ? { recording: { providerUrl: recordingUrlFrom(req.body), durationSeconds: recordingSecondsFrom(req.body) } } : {}),
            statusHistory: [{ status: normalizedStatus, at: new Date() }],
            raw: boundedRaw(req.body)
        });

        if (from) {
            const customer = await Customer.findOne({
                organizationId,
                phone: from,
                isActive: true
            }).lean();
            if (customer) {
                callLog.customerId = customer._id;
                callLog.branchId = customer.branchId;
            }
        }

        await callLog.save();
        emitCallEvent(callLog);
        publishLater(callLog.organizationId);
        if (normalizedStatus === 'completed') scheduleIngest(callLog, config);

        // Return TwiML for the call
        res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thank you for calling. Please hold while we connect you.</Say><Hangup/></Response>');
    })
);

module.exports = router;