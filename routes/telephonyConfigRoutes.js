const express = require('express');

const TelephonyConfig = require('../models/TelephonyConfig');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { requiredString, optionalString, requiredEnum, requiredObjectId } = require('../utils/validators');
const { organizationForRequest } = require('../utils/crmScope');
const { ValidationError, NotFoundError } = require('../utils/errors');
const { recordAudit, snapshotChanges } = require('../utils/audit');
const { encrypt } = require('../utils/crypto');

const router = express.Router();
const PROVIDERS = ['none', 'twilio', 'plivo', 'messagebird', 'other'];
router.use(authMiddleware);

function requestedOrganization(req) {
    return organizationForRequest(req.user, req.query.organizationId || req.body.organizationId);
}

function safe(config, organizationId) {
    if (!config) return {
        organizationId: String(organizationId),
        provider: 'none',
        accountSid: null,
        defaultRegion: null,
        incomingNumber: null,
        outgoingNumber: null,
        hasCredentials: false,
        webhookSecretConfigured: false,
        isEnabled: false
    };
    return { telephonyConfig: config.toSafeObject() };
}

function normalizeCredentials(value) {
    if (value === undefined || value === null) return null;
    if (typeof value === 'string') return requiredString(value, 'credentials', { max: 4000 });
    if (typeof value === 'object' && !Array.isArray(value)) {
        const serialized = JSON.stringify(value);
        if (serialized.length > 4000) throw new ValidationError('credentials is too large.');
        return serialized;
    }
    throw new ValidationError('credentials must be an object or string.');
}

function applyConfig(config, body) {
    if (body.provider !== undefined) config.provider = requiredEnum(body.provider, 'provider', PROVIDERS);
    if (body.defaultRegion !== undefined) config.defaultRegion = optionalString(body.defaultRegion, 'defaultRegion', { max: 64 });
    if (body.incomingNumber !== undefined) config.incomingNumber = optionalString(body.incomingNumber, 'incomingNumber', { max: 32 });
    if (body.outgoingNumber !== undefined) config.outgoingNumber = optionalString(body.outgoingNumber, 'outgoingNumber', { max: 32 });
    if (body.accountSid !== undefined) config.accountSid = optionalString(body.accountSid, 'accountSid', { max: 128 });
    if (body.isEnabled !== undefined) {
        if (typeof body.isEnabled !== 'boolean') throw new ValidationError('isEnabled must be a boolean.');
        config.isEnabled = body.isEnabled;
    }
    if (body.clearCredentials === true) config.credentials = null;
    if (body.credentials !== undefined) {
        const credentials = normalizeCredentials(body.credentials);
        config.credentials = credentials ? encrypt(credentials) : null;
    }
    if (body.clearWebhookSecret === true) config.webhookSecret = null;
    if (body.webhookSecret !== undefined) {
        const secret = optionalString(body.webhookSecret, 'webhookSecret', { max: 256 });
        config.webhookSecret = secret ? encrypt(secret) : null;
    }
}

router.get('/', allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'), asyncHandler(async (req, res) => {
    const organizationId = requestedOrganization(req);
    const config = await TelephonyConfig.findOne({ organizationId });
    const result = safe(config, organizationId);
    res.json(config ? result : { telephonyConfig: result });
}));

router.post('/', allowRoles('super_admin', 'org_admin'), asyncHandler(async (req, res) => {
    const organizationId = requestedOrganization(req);
    if (await TelephonyConfig.exists({ organizationId })) throw new ValidationError('Telephony configuration already exists for this organization.');
    const config = new TelephonyConfig({ organizationId, updatedBy: req.user.id });
    applyConfig(config, req.body);
    await config.save();
    await recordAudit({ req, organizationId, actorId: req.user.id, action: 'create', resource: 'TelephonyConfig', resourceId: config._id });
    res.status(201).json({ telephonyConfig: config.toSafeObject() });
}));

router.patch('/', allowRoles('super_admin', 'org_admin'), asyncHandler(async (req, res) => {
    const organizationId = requestedOrganization(req);
    const config = await TelephonyConfig.findOne({ organizationId });
    if (!config) throw new NotFoundError('Telephony configuration not found for this organization.');
    const before = config.toObject();
    applyConfig(config, req.body);
    config.updatedBy = req.user.id;
    await config.save();
    await recordAudit({ req, organizationId, actorId: req.user.id, action: config.isEnabled ? 'update' : 'deactivate', resource: 'TelephonyConfig', resourceId: config._id, changes: snapshotChanges(before, config, ['provider', 'accountSid', 'defaultRegion', 'incomingNumber', 'outgoingNumber', 'isEnabled']) });
    res.json({ telephonyConfig: config.toSafeObject() });
}));

router.delete('/', allowRoles('super_admin', 'org_admin'), asyncHandler(async (req, res) => {
    const organizationId = requestedOrganization(req);
    const config = await TelephonyConfig.findOne({ organizationId });
    if (!config) throw new NotFoundError('Telephony configuration not found for this organization.');
    config.isEnabled = false;
    config.credentials = null;
    config.webhookSecret = null;
    config.updatedBy = req.user.id;
    await config.save();
    await recordAudit({ req, organizationId, actorId: req.user.id, action: 'deactivate', resource: 'TelephonyConfig', resourceId: config._id });
    res.json({ message: 'Telephony configuration deactivated.', telephonyConfig: config.toSafeObject() });
}));

module.exports = router;
