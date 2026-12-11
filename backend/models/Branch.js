const mongoose = require('mongoose');

const branchSchema = new mongoose.Schema(
    {
        // Tenant boundary. Every branch belongs to exactly one organization.
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Organization',
            required: true,
            index: true
        },

        // Branch codes are unique inside an organization, not globally.
        branchId: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        branchName: {
            type: String,
            required: true,
            trim: true
        },

        address: {
            type: String,
            trim: true
        },

        city: {
            type: String,
            required: true,
            trim: true
        },

        state: {
            type: String,
            trim: true
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

branchSchema.index({ organizationId: 1, branchId: 1 }, { unique: true });

module.exports = mongoose.model('Branch', branchSchema);
