const express = require('express');

const Organization = require('../models/Organization');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { requiredString, optionalString } = require('../utils/validators');
const { isCrossTenant } = require('../utils/tenantScope');
const { requiredEnum } = require('../utils/validators');
const { ValidationError, NotFoundError } = require('../utils/errors');

const router = express.Router();

router.use(authMiddleware);

// POST /api/organizations — central onboarding of a new tenant.
router.post(
    '/',
    allowRoles('super_admin'),
    asyncHandler(async (req, res) => {
        const code = requiredString(req.body.code, 'code', { max: 32 }).toUpperCase();
        const name = requiredString(req.body.name, 'name', { max: 200 });
        const timezone = optionalString(req.body.timezone, 'timezone', { max: 64 });

        const organization = await Organization.create({
            code,
            name,
            settings: timezone ? { timezone } : undefined
        });

        res.status(201).json({
            message: 'Organization created successfully',
            organization
        });
    })
);

// GET /api/organizations — super admin lists all tenants; an organization
// admin sees only its own organization.
router.patch(
    '/:id',
    allowRoles('super_admin', 'org_admin'),
    asyncHandler(async (req, res) => {
        const organization = await Organization.findById(req.params.id);
        if (!organization) throw new NotFoundError('Organization not found.');
        if (!isCrossTenant(req.user) && String(organization._id) !== String(req.user.organizationId)) {
            throw new NotFoundError('Organization not found.');
        }
        if (req.body.name !== undefined) {
            organization.name = requiredString(req.body.name, 'name', { max: 200 });
        }
        if (req.body.status !== undefined) {
            organization.status = requiredEnum(req.body.status, 'status', ['active', 'suspended']);
            organization.isActive = organization.status === 'active';
        }
        if (req.body.timezone !== undefined) {
            const timezone = optionalString(req.body.timezone, 'timezone', { max: 64 });
            if (!timezone) throw new ValidationError('timezone cannot be empty.');
            organization.settings.timezone = timezone;
        }
        if (req.body.currency !== undefined) {
            const currency = requiredString(req.body.currency, 'currency', { min: 3, max: 3 }).toUpperCase();
            organization.settings.currency = currency;
        }
        await organization.save();
        res.json({ message: 'Organization updated successfully', organization });
    })
);

router.get(
    '/',
    allowRoles('super_admin', 'org_admin'),
    asyncHandler(async (req, res) => {
        if (isCrossTenant(req.user)) {
            const organizations = await Organization.find()
                .sort({ createdAt: -1 })
                .lean();
            return res.json({ organizations });
        }

        // Organization documents are the tenant root. They do not carry an
        // organizationId field, so scope by the id from the verified token.
        const organizations = await Organization.find({
            _id: req.user.organizationId
        }).lean();

        return res.json({ organizations });
    })
);

module.exports = router;
