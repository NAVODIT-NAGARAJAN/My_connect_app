const express = require('express');

const Organization = require('../models/Organization');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { requiredString, optionalString } = require('../utils/validators');
const { isCrossTenant } = require('../utils/tenantScope');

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
