const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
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
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Employee',
            required: true,
            index: true
        },
        action: {
            type: String,
            required: true,
            enum: ['create', 'update', 'assign', 'deactivate', 'complete', 'cancel', 'download'],
            index: true
        },
        resource: { type: String, required: true, maxlength: 64, index: true },
        resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
        changes: { type: mongoose.Schema.Types.Mixed, default: null },
        requestId: { type: String, trim: true, maxlength: 128 },
        createdAt: { type: Date, default: Date.now, index: true }
    },
    { versionKey: false }
);

auditLogSchema.index({ organizationId: 1, resource: 1, resourceId: 1, createdAt: -1 });
auditLogSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
