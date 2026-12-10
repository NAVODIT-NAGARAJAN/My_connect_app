const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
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
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200
        },
        email: {
            type: String,
            trim: true,
            lowercase: true,
            maxlength: 254
        },
        phone: {
            type: String,
            required: true,
            trim: true,
            maxlength: 32
        },
        alternatePhone: {
            type: String,
            trim: true,
            maxlength: 32
        },
        address: { type: String, trim: true, maxlength: 500 },
        city: { type: String, trim: true, maxlength: 100 },
        state: { type: String, trim: true, maxlength: 100 },
        notes: { type: String, trim: true, maxlength: 2000 },
        ownerEmployeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Employee',
            default: null,
            index: true
        },
        isActive: { type: Boolean, default: true, index: true }
    },
    { timestamps: true }
);

customerSchema.index({ organizationId: 1, phone: 1 }, { unique: true });
customerSchema.index(
    { organizationId: 1, email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
);
customerSchema.index({ organizationId: 1, branchId: 1, createdAt: -1 });
customerSchema.index({ organizationId: 1, name: 1 });

module.exports = mongoose.model('Customer', customerSchema);
