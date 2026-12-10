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

const MAX_INGEST_BYTES = 25 * 1024 * 1024;
const INGEST_TIMEOUT_MS = 30000;

function isAllowedIngestHost(hostname) {
    const host = String(hostname || '').toLowerCase();
    return host === 'twilio.com' || host.endsWith('.twilio.com')
        || host === 'api.plivo.com' || host.endsWith('.plivo.com')
        || host === 'rest.messagebird.com' || host.endsWith('.messagebird.com');
}

function basicAuthHeader(credentials) {
    if (!credentials) return null;
    const { accountSid, authToken, apiKey, username, password } = credentials;
    const user = accountSid || apiKey || username;
    const pass = authToken || password;
    if (!user || !pass) return null;
    return `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
}

// Copies a provider recording into our own object storage. The provider URL
// is fetched server-side only (never handed to a client), restricted to
// allowlisted provider hosts, size-capped, and authenticated with the
// organization's own provider credentials when present. Returns true when
// bytes were stored; false when they were not (no storage configured, no
// provider URL, disallowed host, or oversized payload). Network failures
// throw so the caller can log and retry via a later webhook delivery.
async function ingestProviderRecording({ config, callLog, credentials } = {}) {
    const recording = (callLog && callLog.recording) || {};
    if (!recording.providerUrl || recording.storageKey) return false;
    if (!recordingStorage.isConfigured(config) && !recordingStorage.publicBaseUrl(config)) return false;

    let parsed;
    try {
        parsed = new URL(recording.providerUrl);
    } catch (error) {
        return false;
    }
    if (parsed.protocol !== 'https:' || !isAllowedIngestHost(parsed.hostname)) return false;

    const headers = {};
    const auth = basicAuthHeader(credentials);
    if (auth) headers.authorization = auth;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), INGEST_TIMEOUT_MS);
    let response;
    try {
        response = await fetch(parsed.toString(), { headers, signal: controller.signal, redirect: 'error' });
    } finally {
        clearTimeout(timer);
    }
    if (!response.ok) {
        throw new Error(`Provider recording download failed (${response.status}).`);
    }
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > MAX_INGEST_BYTES) return false;

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_INGEST_BYTES) return false;
    if (!buffer.length) return false;

    await storeRecordingBytes({
        config,
        callLog,
        body: buffer,
        contentType: response.headers.get('content-type') || recording.contentType || 'audio/mpeg'
    });
    return true;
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
    ingestProviderRecording,
    recordAccess,
    MAX_INGEST_BYTES
};
