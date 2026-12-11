const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/crypto');

const telephonyConfigSchema = new mongoose.Schema(
    {
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Organization',
            required: true,
            index: true,
            unique: true
        },

        provider: {
            type: String,
            enum: ['none', 'twilio', 'plivo', 'messagebird', 'other'],
            default: 'none',
            required: true
        },

        // Encrypted at rest. Never log these values.
        credentials: {
            type: String,
            default: null
        },

        // Plaintext configuration hints safe to return to callers.
        // These are not credentials but identify the deployment.
        accountSid: { type: String, trim: true, default: null },
        defaultRegion: { type: String, trim: true, default: null },

        // Exactly two centrally managed virtual numbers per organization.
        incomingNumber: {
            type: String,
            trim: true,
            default: null,
            maxlength: 32
        },
        outgoingNumber: {
            type: String,
            trim: true,
            default: null,
            maxlength: 32
        },

        // Webhook shared secret used to verify provider webhook requests.
        webhookSecret: {
            type: String,
            trim: true,
            default: null,
            maxlength: 256
        },

        isEnabled: {
            type: Boolean,
            default: false
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Employee',
            default: null,
            index: true
        }
    },
    { timestamps: true }
);

telephonyConfigSchema.methods.toSafeObject = function toSafeObject() {
    return {
        id: String(this._id),
        organizationId: String(this.organizationId),
        provider: this.provider,
        accountSid: this.accountSid,
        defaultRegion: this.defaultRegion,
        incomingNumber: this.incomingNumber,
        outgoingNumber: this.outgoingNumber,
        hasCredentials: Boolean(this.credentials),
        webhookSecretConfigured: Boolean(this.webhookSecret),
        isEnabled: this.isEnabled,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt
    };
};

module.exports = mongoose.model('TelephonyConfig', telephonyConfigSchema);
module.exports.decryptCredentials = function decryptCredentials(config) {
    return decrypt(config.credentials || null);
};