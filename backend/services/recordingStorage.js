const crypto = require('crypto');
const { ValidationError } = require('../utils/errors');

// Provider-neutral recording storage backed by any S3-compatible object
// store. Requests are signed with SigV4 using only Node built-ins; there is
// deliberately no AWS SDK dependency. Storage stays optional at runtime:
// when it is not provisioned, callers keep metadata and report recordings
// as unavailable instead of failing the request.

const REQUEST_TIMEOUT_MS = 30000;
const MAX_PRESIGN_EXPIRES_SECONDS = 900;
const EMPTY_PAYLOAD_HASH = crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex');

const REQUIRED_FIELDS = [
    ['bucket', 'RECORDING_STORAGE_BUCKET'],
    ['endpoint', 'RECORDING_STORAGE_ENDPOINT'],
    ['accessKeyId', 'RECORDING_STORAGE_ACCESS_KEY_ID'],
    ['secretAccessKey', 'RECORDING_STORAGE_SECRET_ACCESS_KEY']
];

function field(value) {
    return typeof value === 'string' ? value.trim() : '';
}

// Accepts either the full app config (with a recordingStorage section) or
// the recordingStorage section itself.
function storageOf(config) {
    if (config && config.recordingStorage && typeof config.recordingStorage === 'object') {
        return config.recordingStorage;
    }
    return config || {};
}

function normalizeStorage(storage) {
    return {
        bucket: field(storage.bucket),
        endpoint: field(storage.endpoint).replace(/\/+$/, ''),
        region: field(storage.region) || 'auto',
        accessKeyId: field(storage.accessKeyId),
        secretAccessKey: field(storage.secretAccessKey),
        publicBaseUrl: field(storage.publicBaseUrl).replace(/\/+$/, '')
    };
}

function isConfigured(config) {
    const storage = storageOf(config);
    return REQUIRED_FIELDS.every(([name]) => Boolean(field(storage[name])));
}

function assertConfigured(config) {
    const storage = storageOf(config);
    const missing = REQUIRED_FIELDS
        .filter(([name]) => !field(storage[name]))
        .map(([, envName]) => envName);
    if (missing.length > 0) {
        throw new ValidationError(`Recording storage is not configured (missing: ${missing.join(', ')}).`);
    }
    return normalizeStorage(storage);
}

// Object keys are derived from server-side IDs only, never from client or
// provider-supplied strings.
function storageKeyFor(organizationId, callLogId) {
    const organization = organizationId == null ? '' : String(organizationId).trim();
    const callLog = callLogId == null ? '' : String(callLogId).trim();
    const unsafe = (value) => /[/\\]|\.\./.test(value);
    if (!organization || !callLog || unsafe(organization) || unsafe(callLog)) {
        throw new TypeError('storageKeyFor requires an organizationId and a callLogId.');
    }
    return `recordings/${organization}/${callLog}.audio`;
}

function strictEncode(value) {
    return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
        `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeKey(key) {
    return String(key).split('/').map(strictEncode).join('/');
}

function objectUrl(storage, key) {
    return `${storage.endpoint}/${storage.bucket}/${encodeKey(key)}`;
}

function sha256Hex(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key, data) {
    return crypto.createHmac('sha256', key).update(data).digest();
}

function signingContext(storage) {
    const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const region = storage.region || 'auto';
    return {
        amzDate,
        dateStamp,
        region,
        scope: `${dateStamp}/${region}/s3/aws4_request`
    };
}

function signingKey(secretAccessKey, dateStamp, region) {
    const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, 's3');
    return hmacSha256(kService, 'aws4_request');
}

function sign({ storage, method, url, payloadHash, extraHeaders }) {
    const context = signingContext(storage);
    const parsed = new URL(url);
    const headerMap = {
        host: parsed.host,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': context.amzDate
    };
    for (const [name, value] of Object.entries(extraHeaders || {})) {
        headerMap[name.toLowerCase()] = String(value).trim();
    }
    const names = Object.keys(headerMap).sort();
    const canonicalHeaders = `${names.map((name) => `${name}:${headerMap[name]}`).join('\n')}\n`;
    const signedHeaders = names.join(';');
    const canonicalRequest = [method, parsed.pathname, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const stringToSign = ['AWS4-HMAC-SHA256', context.amzDate, context.scope, sha256Hex(canonicalRequest)].join('\n');
    const signature = crypto
        .createHmac('sha256', signingKey(storage.secretAccessKey, context.dateStamp, context.region))
        .update(stringToSign)
        .digest('hex');
    return {
        amzDate: context.amzDate,
        authorization: `AWS4-HMAC-SHA256 Credential=${storage.accessKeyId}/${context.scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
    };
}

async function request(url, init) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
        if (error && error.name === 'AbortError') {
            const timeoutError = new Error('Recording storage request timed out.');
            timeoutError.code = 'STORAGE_TIMEOUT';
            throw timeoutError;
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

function errorCodeFromXml(text) {
    const match = /<Code>([^<]+)<\/Code>/.exec(text || '');
    return match ? match[1] : null;
}

// Error messages stay free of credentials and response bodies; the status
// (and provider error code, when present) is attached for callers.
async function responseFailure(response) {
    const text = await response.text().catch(() => '');
    const code = errorCodeFromXml(text);
    const error = new Error(`Recording storage request failed with status ${response.status}.`);
    error.statusCode = response.status;
    if (code) error.code = code;
    return error;
}

async function putObject({ config, key, body, contentType } = {}) {
    const storage = assertConfigured(config);
    if (!key) throw new ValidationError('putObject requires an object key.');
    if (!Buffer.isBuffer(body)) throw new ValidationError('putObject requires the object body as a Buffer.');

    const trimmedContentType = contentType ? String(contentType).trim() : '';
    const url = objectUrl(storage, key);
    const payloadHash = sha256Hex(body);
    const signed = sign({
        storage,
        method: 'PUT',
        url,
        payloadHash,
        extraHeaders: trimmedContentType ? { 'content-type': trimmedContentType } : {}
    });
    const headers = {
        authorization: signed.authorization,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': signed.amzDate
    };
    if (trimmedContentType) headers['content-type'] = trimmedContentType;

    const response = await request(url, { method: 'PUT', headers, body });
    if (!response.ok) throw await responseFailure(response);
    return { etag: response.headers.get('etag'), bytes: body.length };
}

async function getObject({ config, key } = {}) {
    const storage = assertConfigured(config);
    if (!key) throw new ValidationError('getObject requires an object key.');

    const url = objectUrl(storage, key);
    const signed = sign({ storage, method: 'GET', url, payloadHash: EMPTY_PAYLOAD_HASH, extraHeaders: {} });
    const response = await request(url, {
        method: 'GET',
        headers: {
            authorization: signed.authorization,
            'x-amz-content-sha256': EMPTY_PAYLOAD_HASH,
            'x-amz-date': signed.amzDate
        }
    });
    if (!response.ok) throw await responseFailure(response);

    const body = Buffer.from(await response.arrayBuffer());
    return {
        body,
        contentType: response.headers.get('content-type'),
        bytes: body.length,
        etag: response.headers.get('etag')
    };
}

function createPresignedGetUrl({ config, key, expiresSeconds = 300 } = {}) {
    const storage = assertConfigured(config);
    if (!key) throw new ValidationError('createPresignedGetUrl requires an object key.');

    const expires = Math.min(
        MAX_PRESIGN_EXPIRES_SECONDS,
        Math.max(1, Math.floor(Number(expiresSeconds) || 300))
    );
    const context = signingContext(storage);
    const url = objectUrl(storage, key);
    const parsed = new URL(url);
    const params = [
        ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
        ['X-Amz-Credential', `${storage.accessKeyId}/${context.scope}`],
        ['X-Amz-Date', context.amzDate],
        ['X-Amz-Expires', String(expires)],
        ['X-Amz-SignedHeaders', 'host']
    ];
    const canonicalQuery = params
        .map(([name, value]) => [strictEncode(name), strictEncode(value)])
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
        .map(([name, value]) => `${name}=${value}`)
        .join('&');
    const canonicalRequest = ['GET', parsed.pathname, canonicalQuery, `host:${parsed.host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
    const stringToSign = ['AWS4-HMAC-SHA256', context.amzDate, context.scope, sha256Hex(canonicalRequest)].join('\n');
    const signature = crypto
        .createHmac('sha256', signingKey(storage.secretAccessKey, context.dateStamp, context.region))
        .update(stringToSign)
        .digest('hex');
    return `${url}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function publicBaseUrl(config) {
    return normalizeStorage(storageOf(config)).publicBaseUrl;
}

// Public-read buckets only: reads without signing when a public base URL is
// configured. Returns null when it is not, so callers can fall back.
async function readPublic({ config, key } = {}) {
    const storage = normalizeStorage(storageOf(config));
    if (!storage.publicBaseUrl) return null;
    if (!key) throw new ValidationError('readPublic requires an object key.');

    const response = await request(`${storage.publicBaseUrl}/${encodeKey(key)}`, { method: 'GET' });
    if (!response.ok) throw await responseFailure(response);

    const body = Buffer.from(await response.arrayBuffer());
    return {
        body,
        contentType: response.headers.get('content-type'),
        bytes: body.length,
        etag: response.headers.get('etag')
    };
}

// Writes to a public prefix without signing. Only used when signed S3
// storage is not configured but a public base URL is; puts are never
// attempted against a provider URL.
async function putPublic({ config, key, body, contentType } = {}) {
    const storage = normalizeStorage(storageOf(config));
    if (!storage.publicBaseUrl) {
        throw new ValidationError('Public recording storage is not configured (RECORDING_STORAGE_PUBLIC_BASE_URL is not set).');
    }
    if (!key) throw new ValidationError('putPublic requires an object key.');
    if (!Buffer.isBuffer(body)) throw new ValidationError('putPublic requires the object body as a Buffer.');

    const headers = {};
    if (contentType) headers['content-type'] = String(contentType).trim();
    const response = await request(`${storage.publicBaseUrl}/${encodeKey(key)}`, { method: 'PUT', headers, body });
    if (!response.ok) throw await responseFailure(response);
    return { etag: response.headers.get('etag'), bytes: body.length };
}

// Runs fn with storage operations bound to config, or yields null when
// storage is not configured.
async function withConfig(config, fn) {
    if (!isConfigured(config)) return null;
    const storage = {
        putObject: ({ key, body, contentType }) => putObject({ config, key, body, contentType }),
        getObject: ({ key }) => getObject({ config, key }),
        createPresignedGetUrl: ({ key, expiresSeconds }) => createPresignedGetUrl({ config, key, expiresSeconds }),
        readPublic: ({ key }) => readPublic({ config, key }),
        putPublic: ({ key, body, contentType }) => putPublic({ config, key, body, contentType }),
        publicBaseUrl: () => publicBaseUrl(config),
        storageKeyFor
    };
    return fn(storage);
}

module.exports = {
    isConfigured,
    publicBaseUrl,
    withConfig,
    storageKeyFor,
    putObject,
    getObject,
    createPresignedGetUrl,
    readPublic,
    putPublic
};
