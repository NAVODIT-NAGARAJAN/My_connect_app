const mongoose = require('mongoose');

const CHANNEL_VALUES = ['call', 'email', 'sms', 'whatsapp', 'meeting', 'other'];
const STATUS_VALUES = ['scheduled', 'in_progress', 'completed', 'cancelled', 'missed'];

const followUpSchema = new mongoose.Schema(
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
            required: true,
            index: true
        },
        leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
        assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
        scheduledAt: { type: Date, required: true, index: true },
        channel: { type: String, enum: CHANNEL_VALUES, required: true },
        status: { type: String, enum: STATUS_VALUES, default: 'scheduled', index: true },
        subject: { type: String, required: true, trim: true, maxlength: 200 },
        notes: { type: String, trim: true, maxlength: 2000 },
        completedAt: { type: Date, default: null },
        // Set once, when the reminder is delivered, so a follow-up is reminded
        // exactly once even if the sweep runs more than once.
        reminderSentAt: { type: Date, default: null },
        outcome: { type: String, trim: true, maxlength: 1000 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true }
    },
    { timestamps: true }
);

followUpSchema.index({ status: 1, reminderSentAt: 1, scheduledAt: 1 });
followUpSchema.index({ organizationId: 1, status: 1, scheduledAt: 1 });
followUpSchema.index({ organizationId: 1, branchId: 1, assignedTo: 1, scheduledAt: 1 });
followUpSchema.index({ organizationId: 1, leadId: 1, scheduledAt: -1 });

module.exports = mongoose.model('FollowUp', followUpSchema);
module.exports.CHANNEL_VALUES = CHANNEL_VALUES;
module.exports.STATUS_VALUES = STATUS_VALUES;
