const mongoose = require('mongoose');

// One organization = one tenant. Telephony credentials and the shared
// incoming/outgoing numbers will hang off this document in a later
// milestone; the tenant boundary itself is established here.
const organizationSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            uppercase: true,
            minlength: 2,
            maxlength: 32
        },

        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200
        },

        status: {
            type: String,
            enum: ['active', 'suspended'],
            default: 'active'
        },

        isActive: {
            type: Boolean,
            default: true
        },

        settings: {
            timezone: {
                type: String,
                default: 'Asia/Kolkata'
            },
            currency: {
                type: String,
                default: 'INR'
            }
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);
