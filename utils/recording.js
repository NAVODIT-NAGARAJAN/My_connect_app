const AuditLog = require('../models/AuditLog');
const recordingStorage = require('../services/recordingStorage');
const { ValidationError } = require('./errors');

// Recordings are addressed by server-side IDs only. A providerUrl is never
// returned to a client and must never be used as an object-storage key.

function recordingMeta(callLog) {
    const recording = (callLog && callLog.recording) || {};
    const available = Boolean(recording.providerUrl || recording.storageKey);
    if (!available) return { available: false };
    return {
        available: true,
        durationSeconds: recording.durationSeconds ?? null,
        contentType: recording.contentType ?? null,
        bytes: recording.bytes ?? null
    };
}

async function storeRecordingBytes({ config, callLog, body, contentType } = {}) {
    if (!callLog) throw new ValidationError('storeRecordingBytes requires a call log.');
    const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body || '');

    if (!callLog.recording) callLog.recording = {};
    const resolvedContentType = contentType || callLog.recording.contentType || 'audio/mpeg';
    callLog.recording.contentType = resolvedContentType;
    callLog.recording.bytes = buffer.length;

    if (recordingStorage.isConfigured(config)) {
        const key = recordingStorage.storageKeyFor(callLog.organizationId, callLog._id);
        await recordingStorage.putObject({ config, key, body: buffer, contentType: resolvedContentType });
        callLog.recording.storageKey = key;
    } else if (recordingStorage.publicBaseUrl(config)) {
        // Public-read prefix: store the bytes so they can be read back
        // unsigned. No signed S3 storage is configured, so the object key
        // is still server-derived, never provider-derived.
        const key = recordingStorage.storageKeyFor(callLog.organizationId, callLog._id);
        await recordingStorage.putPublic({ config, key, body: buffer, contentType: resolvedContentType });
        callLog.recording.storageKey = key;
    }

    await callLog.save();
    return callLog;
}

// Resolves recording bytes without ever handing a provider URL to the
// client: bytes must already have been copied into our own object storage
// under a server-derived key. A providerUrl alone is not playable content;
// reporting it unavailable is safer than exposing or fetching an external
// recording locator.
async function deliverRecording({ config, callLog } = {}) {
    const recording = (callLog && callLog.recording) || {};

    if (recording.storageKey) {
        if (recordingStorage.isConfigured(config)) {
            const stored = await recordingStorage.getObject({ config, key: recording.storageKey });
            return {
                kind: 'bytes',
                body: stored.body,
                contentType: stored.contentType || recording.contentType || 'audio/mpeg',
                bytes: stored.bytes
            };
        }
        const publicObject = await recordingStorage.readPublic({ config, key: recording.storageKey });
        if (publicObject) {
            return {
                kind: 'bytes',
                body: publicObject.body,
                contentType: publicObject.contentType || recording.contentType || 'audio/mpeg',
                bytes: publicObject.bytes
            };
        }
        return { kind: 'unavailable' };
    }

    return { kind: 'unavailable' };
}

// Audits a recording download. The provider URL and storage key are never
// written into the audit record.
async function recordAccess({ req, callLog, actorId } = {}) {
    if (!callLog || !actorId) return null;
    return AuditLog.create({
        organizationId: callLog.organizationId,
        branchId: callLog.branchId || null,
        actorId,
        action: 'download',
        resource: 'CallLog',
        resourceId: callLog._id,
        changes: null,
        requestId: (req && (req.id || (req.headers && req.headers['x-request-id']))) || undefined
    });
}

module.exports = {
    recordingMeta,
    deliverRecording,
    storeRecordingBytes,
    recordAccess
};
