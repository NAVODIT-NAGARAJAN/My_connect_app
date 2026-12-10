const express = require('express');
const bcrypt = require('bcryptjs');

const Employee = require('../models/Employee');
const Organization = require('../models/Organization');
const authMiddleware = require('../middleware/authMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { ValidationError, AuthenticationError, ForbiddenError } = require('../utils/errors');
const { requiredString } = require('../utils/validators');
const { signAccessToken } = require('../utils/tokens');

const router = express.Router();

// A fixed hash is compared when the employee is unknown, so response time
// does not reveal whether an employee ID exists.
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8.UfN0Y6XbY7g5g9uH1G3oA5AvV3Xe';

// POST /api/auth/login
router.post(
    '/login',
    asyncHandler(async (req, res) => {
        const employeeId = requiredString(req.body.employeeId, 'employeeId', {
            max: 64
        }).toUpperCase();
        const password = requiredString(req.body.password, 'password', {
            max: 128
        });
        const organizationCode = req.body.organizationCode
            ? requiredString(req.body.organizationCode, 'organizationCode', {
                  max: 32
              }).toUpperCase()
            : null;

        const candidates = await Employee.find({ employeeId })
            .select('+passwordHash')
            .limit(5);

        let employee = null;

        if (candidates.length === 1) {
            employee = candidates[0];
        } else if (candidates.length > 1) {
            // The same employee code exists in several organizations, so the
            // caller must state which organization it is logging in to.
            if (!organizationCode) {
                throw new ValidationError(
                    'organizationCode is required for this employee ID.'
                );
            }

            const organization = await Organization.findOne({
                code: organizationCode
            }).lean();

            if (!organization) {
                throw new AuthenticationError('Invalid credentials.');
            }

            employee =
                candidates.find(
                    (item) =>
                        String(item.organizationId) === String(organization._id)
                ) || null;
        }

        const passwordMatches = await bcrypt.compare(
            password,
            employee ? employee.passwordHash : DUMMY_HASH
        );

        if (!employee || !passwordMatches) {
            throw new AuthenticationError('Invalid employee ID or password.');
        }

        if (!employee.isActive) {
            throw new AuthenticationError(
                'This account is inactive.',
                'ACCOUNT_INACTIVE'
            );
        }

        if (employee.role !== 'super_admin') {
            const organization = await Organization.findById(
                employee.organizationId
            ).lean();

            if (!organization || !organization.isActive || organization.status !== 'active') {
                throw new ForbiddenError('This organization is not active.');
            }
        }

        employee.lastLoginAt = new Date();
        // The login timestamp should not break the request if it fails.
        await Employee.updateOne(
            { _id: employee._id },
            { $set: { lastLoginAt: employee.lastLoginAt } }
        ).catch(() => {});

        const token = signAccessToken(employee);

        return res.status(200).json({
            message: 'Login successful',
            token,
            employee: employee.toSafeJSON()
        });
    })
);

// GET /api/auth/me
router.get('/me', authMiddleware, (req, res) => {
    res.json({ user: req.user });
});

// GET /api/auth/me/organization — the caller's organization record.
router.get(
    '/me/organization',
    authMiddleware,
    asyncHandler(async (req, res) => {
        if (!req.user.organizationId) {
            throw new ForbiddenError('This account is not linked to an organization.');
        }

        // Organization documents are the tenant root, so they carry no
        // organizationId of their own. Scope by the validated user claim.
        const organization = await Organization.findById(
            req.user.organizationId
        ).lean();

        if (!organization) {
            throw new ForbiddenError('Organization not found.');
        }

        res.json({ organization });
    })
);

module.exports = router;
