const express = require('express');

const Branch = require('../models/Branch');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const {
    requiredString,
    optionalString,
    requiredObjectId
} = require('../utils/validators');

const { tenantFilter, assertSameOrganization } = require('../utils/tenantScope');

const router = express.Router();

router.use(authMiddleware);

// Creates a branch inside the caller's organization. A central super admin
// must name the target organization explicitly.
router.post(
    '/',
    allowRoles('super_admin', 'org_admin'),
    asyncHandler(async (req, res) => {
        const organizationId =
            req.user.role === 'super_admin'
                ? requiredObjectId(req.body.organizationId, 'organizationId')
                : req.user.organizationId;

        assertSameOrganization(req.user, organizationId);

        const branchId = requiredString(req.body.branchId, 'branchId', {
            max: 32
        }).toUpperCase();
        const branchName = requiredString(req.body.branchName, 'branchName', {
            max: 200
        });
        const city = requiredString(req.body.city, 'city', { max: 100 });
        const address = optionalString(req.body.address, 'address');
        const state = optionalString(req.body.state, 'state', { max: 100 });

        const branch = await Branch.create({
            organizationId,
            branchId,
            branchName,
            city,
            address,
            state
        });

        res.status(201).json({
            message: 'Branch created successfully',
            branch
        });
    })
);

// GET /api/branches — scoped to the caller's organization.
router.get(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager', 'employee'),
    asyncHandler(async (req, res) => {
        const filter = tenantFilter(req.user, {});

        // A central super admin has no organization of its own, so it must
        // name the tenant it wants to inspect.
        if (!req.user.organizationId) {
            filter.organizationId = requiredObjectId(
                req.query.organizationId,
                'organizationId'
            );
        }

        if (req.user.role === 'branch_manager' || req.user.role === 'employee') {
            filter._id = req.user.branchId;
        }

        const branches = await Branch.find(filter).sort({ createdAt: -1 }).lean();

        res.json({ branches });
    })
);

// GET /api/branches/:id — single branch, never from another organization.
router.get(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        const id = requiredObjectId(req.params.id, 'branch id');
        const filter = tenantFilter(req.user, { _id: id });

        if (req.user.role === 'branch_manager') {
            filter._id = req.user.branchId;
        }

        const branch = await Branch.findOne(filter).lean();

        if (!branch) {
            return res.status(404).json({
                message: 'Branch not found.',
                code: 'NOT_FOUND'
            });
        }

        return res.json({ branch });
    })
);

module.exports = router;
