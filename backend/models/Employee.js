const mongoose = require('mongoose');

const ROLE_VALUES = ['super_admin', 'org_admin', 'branch_manager', 'employee'];

const employeeSchema = new mongoose.Schema(
    {
        // Tenant boundary. Null only for the central super admin.
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Organization',
            default: null,
            index: true
        },

        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Branch',
            default: null,
            index: true
        },

        // Employee codes are unique inside an organization.
        employeeId: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            trim: true,
            lowercase: true
        },

        phone: {
            type: String,
            trim: true
        },

        passwordHash: {
            type: String,
            required: true
        },

        role: {
            type: String,
            enum: ROLE_VALUES,
            default: 'employee'
        },

        isActive: {
            type: Boolean,
            default: true
        },

        lastLoginAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

employeeSchema.index({ organizationId: 1, employeeId: 1 }, { unique: true });
employeeSchema.index({ organizationId: 1, branchId: 1, isActive: 1 });

// A non-super-admin account must belong to an organization, and every
// branch-level role must be pinned to a branch. Mongoose 9 hooks are
// synchronous, so violations are reported through invalidate().
employeeSchema.pre('validate', function enforceTenantFields() {
    if (this.role !== 'super_admin' && !this.organizationId) {
        this.invalidate(
            'organizationId',
            'Only super_admin accounts may omit organizationId.'
        );
    }

    if (
        (this.role === 'branch_manager' || this.role === 'employee') &&
        !this.branchId
    ) {
        this.invalidate('branchId', `Role ${this.role} requires a branchId.`);
    }
});

employeeSchema.methods.toSafeJSON = function toSafeJSON() {
    return {
        id: String(this._id),
        employeeId: this.employeeId,
        name: this.name,
        email: this.email,
        phone: this.phone,
        role: this.role,
        organizationId: this.organizationId ? String(this.organizationId) : null,
        branchId: this.branchId ? String(this.branchId) : null,
        isActive: this.isActive,
        lastLoginAt: this.lastLoginAt
    };
};

module.exports = mongoose.model('Employee', employeeSchema);
module.exports.ROLE_VALUES = ROLE_VALUES;
