const mongoose = require('mongoose');

const DIRECTION_VALUES = ['incoming', 'outgoing'];
const STATUS_VALUES = ['initiated', 'ringing', 'answered', 'completed', 'missed', 'busy', 'failed', 'cancelled'];

const statusHistorySchema = new mongoose.Schema(
    {
        status: { type: String, enum: STATUS_VALUES, required: true },
        at: { type: Date, required: true }
    },
    { _id: false }
);

const callLogSchema = new mongoose.Schema(
    {
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Organization',
            required: true,
            index: true
        },
        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Branch',
            default: null,
            index: true
        },

        // Provider identifiers. providerCallId + organizationId is unique so
        // repeated webhook deliveries are idempotent.
        provider: { type: String, trim: true, default: null },
        providerCallId: { type: String, trim: true, default: null },

        // Idempotency key computed by the adapter from the provider payload.
        idempotencyKey: { type: String, trim: true, default: null },

        direction: { type: String, enum: DIRECTION_VALUES, required: true },
        status: { type: String, enum: STATUS_VALUES, default: 'initiated', index: true },

        fromNumber: { type: String, trim: true, maxlength: 32 },
        toNumber: { type: String, trim: true, maxlength: 32 },

        // Agent who handled or initiated the call.
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Employee',
            default: null,
            index: true
        },
        customerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Customer',
            default: null,
            index: true
        },
        leadId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Lead',
            default: null,
            index: true
        },

        startedAt: { type: Date, default: null },
        answeredAt: { type: Date, default: null },
        endedAt: { type: Date, default: null },
        durationSeconds: { type: Number, default: 0, min: 0 },

        // Recording metadata populated in Phase 4.
        recording: {
            // URLs issued by the telephony provider. Stored but never returned
            // to a client; playback only ever goes through /api/call-logs/:id/recording.
            providerUrl: { type: String, default: null },
            storageKey: { type: String, default: null },
            durationSeconds: { type: Number, default: null },
            contentType: { type: String, default: null },
            bytes: { type: Number, default: null }
        },

        statusHistory: {
            type: [statusHistorySchema],
            default: []
        },

        // Raw provider payload for audit/debug. Bounded size only.
        raw: { type: mongoose.Schema.Types.Mixed, default: null }
    },
    { timestamps: true }
);

callLogSchema.index({ organizationId: 1, providerCallId: 1 }, { unique: true, partialFilterExpression: { providerCallId: { $type: 'string' } } });
callLogSchema.index({ organizationId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
callLogSchema.index({ organizationId: 1, direction: 1, status: 1, createdAt: -1 });
callLogSchema.index({ organizationId: 1, branchId: 1, employeeId: 1, createdAt: -1 });
callLogSchema.index({ organizationId: 1, customerId: 1, createdAt: -1 });

callLogSchema.methods.toSafeObject = function toSafeObject() {
    return {
        id: String(this._id),
        organizationId: String(this.organizationId),
        branchId: this.branchId ? String(this.branchId) : null,
        provider: this.provider,
        direction: this.direction,
        status: this.status,
        fromNumber: this.fromNumber,
        toNumber: this.toNumber,
        employeeId: this.employeeId ? String(this.employeeId) : null,
        customerId: this.customerId ? String(this.customerId) : null,
        leadId: this.leadId ? String(this.leadId) : null,
        startedAt: this.startedAt,
        answeredAt: this.answeredAt,
        endedAt: this.endedAt,
        durationSeconds: this.durationSeconds,
        recordingAvailable: Boolean(this.recording && (this.recording.providerUrl || this.recording.storageKey)),
        // Metadata only; never the provider URL or object key.
        recording: this.recording ? {
            available: Boolean(this.recording.providerUrl || this.recording.storageKey),
            durationSeconds: this.recording.durationSeconds ?? null,
            contentType: this.recording.contentType ?? null,
            bytes: this.recording.bytes ?? null
        } : { available: false, durationSeconds: null, contentType: null, bytes: null },
        statusHistory: this.statusHistory,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt
    };
};

module.exports = mongoose.model('CallLog', callLogSchema);
module.exports.DIRECTION_VALUES = DIRECTION_VALUES;
module.exports.STATUS_VALUES = STATUS_VALUES;