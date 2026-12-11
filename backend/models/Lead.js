const mongoose = require('mongoose');

const STATUS_VALUES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];
const PRIORITY_VALUES = ['low', 'medium', 'high', 'urgent'];
const SOURCE_VALUES = ['website', 'referral', 'phone', 'email', 'social', 'advertisement', 'walk_in', 'other'];

const leadSchema = new mongoose.Schema(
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
        customerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Customer',
            required: true,
            index: true
        },
        title: { type: String, required: true, trim: true, maxlength: 200 },
        description: { type: String, trim: true, maxlength: 2000 },
        status: { type: String, enum: STATUS_VALUES, default: 'new', index: true },
        priority: { type: String, enum: PRIORITY_VALUES, default: 'medium', index: true },
        source: { type: String, enum: SOURCE_VALUES, required: true, index: true },
        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Employee',
            default: null,
            index: true
        },
        assignmentHistory: [
            {
                employeeId: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: 'Employee',
                    required: true
                },
                assignedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: 'Employee',
                    required: true
                },
                assignedAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ],
        expectedValue: { type: Number, min: 0, default: null },
        expectedCloseDate: { type: Date, default: null },
        lostReason: { type: String, trim: true, maxlength: 500 },
        isActive: { type: Boolean, default: true, index: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true }
    },
    { timestamps: true }
);

leadSchema.index({ organizationId: 1, status: 1, priority: 1, createdAt: -1 });
leadSchema.index({ organizationId: 1, branchId: 1, assignedTo: 1, status: 1 });
leadSchema.index({ organizationId: 1, customerId: 1 });

module.exports = mongoose.model('Lead', leadSchema);
module.exports.STATUS_VALUES = STATUS_VALUES;
module.exports.PRIORITY_VALUES = PRIORITY_VALUES;
module.exports.SOURCE_VALUES = SOURCE_VALUES;
