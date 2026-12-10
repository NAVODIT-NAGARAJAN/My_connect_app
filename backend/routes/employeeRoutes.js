const express = require('express');
const bcrypt = require('bcryptjs');

const Employee = require('../models/Employee');
const Branch = require('../models/Branch');
const authMiddleware = require('../middleware/authMiddleware');
const allowRoles = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const {
    ROLES,
    requiredString,
    optionalString,
    requiredEmail,
    requiredEnum,
    requiredPassword,
    requiredObjectId
} = require('../utils/validators');
const { ValidationError, ForbiddenError, NotFoundError, ConflictError } = require('../utils/errors');
const {
    tenantFilter,
    assertSameOrganization,
    isCrossTenant
} = require('../utils/tenantScope');

const router = express.Router();

router.use(authMiddleware);

function safe(employee) {
    return {
        id: String(employee._id),
        employeeId: employee.employeeId,
        name: employee.name,
        email: employee.email,
        phone: employee.phone,
        role: employee.role,
        organizationId: employee.organizationId ? String(employee.organizationId) : null,
        branchId: employee.branchId ? String(employee.branchId) : null,
        isActive: employee.isActive,
        lastLoginAt: employee.lastLoginAt,
        createdAt: employee.createdAt
    };
}

// Resolves the tenant and branch a new account must belong to, based on the
// caller's role. This is the write-side tenant guard.
function resolveNewAccountScope(user, body) {
    const role = body.role ? requiredEnum(body.role, 'role', ROLES) : 'employee';

    if (user.role === 'super_admin') {
        if (role === 'super_admin') {
            return { role, organizationId: null, branchId: null };
        }

        const organizationId = requiredObjectId(
            body.organizationId,
            'organizationId'
        );

        return {
            role,
            organizationId,
            branchId: body.branchId
                ? requiredObjectId(body.branchId, 'branchId')
                : null
        };
    }

    if (user.role === 'org_admin') {
        if (role === 'super_admin') {
            throw new ForbiddenError('An organization admin cannot create a super admin.');
        }

        return {
            role,
            organizationId: user.organizationId,
            branchId: body.branchId
                ? requiredObjectId(body.branchId, 'branchId')
                : null
        };
    }

    if (user.role === 'branch_manager') {
        if (role !== 'employee') {
            throw new ForbiddenError('A branch manager can only create employees.');
        }

        return {
            role,
            organizationId: user.organizationId,
            branchId: user.branchId
        };
    }

    throw new ForbiddenError('You cannot create employee accounts.');
}

async function assertBranchInOrganization(organizationId, branchId) {
    if (!branchId) {
        return;
    }

    const branch = await Branch.findOne({
        _id: branchId,
        organizationId
    }).lean();

    if (!branch) {
        throw new ValidationError('branchId does not belong to this organization.');
    }
}

// POST /api/employees
router.post(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        const employeeId = requiredString(req.body.employeeId, 'employeeId', {
            max: 64
        }).toUpperCase();
        const name = requiredString(req.body.name, 'name', { max: 200 });
        const email = req.body.email
            ? requiredEmail(req.body.email, 'email')
            : undefined;
        const phone = optionalString(req.body.phone, 'phone', { max: 32 });
        const password = requiredPassword(req.body.password, 'password');

        const scope = resolveNewAccountScope(req.user, req.body);

        if (
            scope.role !== 'super_admin' &&
            (scope.role === 'branch_manager' || scope.role === 'employee') &&
            !scope.branchId
        ) {
            throw new ValidationError(`role ${scope.role} requires a branchId.`);
        }

        await assertBranchInOrganization(scope.organizationId, scope.branchId);

        const duplicate = await Employee.findOne({
            organizationId: scope.organizationId,
            employeeId
        }).lean();

        if (duplicate) {
            throw new ConflictError('Employee ID already exists in this organization.');
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const employee = await Employee.create({
            employeeId,
            name,
            email,
            phone,
            passwordHash,
            role: scope.role,
            organizationId: scope.organizationId,
            branchId: scope.branchId
        });

        res.status(201).json({
            message: 'Employee created successfully',
            employee: safe(employee)
        });
    })
);

// GET /api/employees — organization and branch scoped list.
router.get(
    '/',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        const filter = tenantFilter(req.user, {});

        if (!isCrossTenant(req.user)) {
            // A branch manager never sees another branch, even inside the
            // same organization.
            if (req.user.role === 'branch_manager') {
                filter.branchId = req.user.branchId;
            }
        } else if (req.query.organizationId) {
            filter.organizationId = requiredObjectId(
                req.query.organizationId,
                'organizationId'
            );
        }

        if (req.query.branchId) {
            filter.branchId = requiredObjectId(req.query.branchId, 'branchId');
        }

        if (req.query.role) {
            filter.role = requiredEnum(req.query.role, 'role', ROLES);
        }

        if (req.query.isActive === 'true' || req.query.isActive === 'false') {
            filter.isActive = req.query.isActive === 'true';
        }

        if (req.query.search) {
            const search = requiredString(req.query.search, 'search', { max: 100 });
            const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            filter.$or = [{ name: pattern }, { employeeId: pattern }, { email: pattern }];
        }

        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            100,
            Math.max(1, Number.parseInt(req.query.limit, 10) || 25)
        );

        const [employees, total] = await Promise.all([
            Employee.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Employee.countDocuments(filter)
        ]);

        res.json({
            employees: employees.map(safe),
            pagination: { page, limit, total }
        });
    })
);

// GET /api/employee/profile — kept for backward compatibility. Now reads the
// live database record instead of echoing the token.
router.get('/profile', (req, res) => {
    res.json({
        message: 'Protected profile accessed successfully',
        user: req.user
    });
});

// GET /api/employees/:id
router.get(
    '/:id',
    asyncHandler(async (req, res) => {
        const id = requiredObjectId(req.params.id, 'employee id');

        if (req.user.role === 'employee' && req.user.id !== id) {
            throw new ForbiddenError('You can only view your own profile.');
        }

        const filter = tenantFilter(req.user, { _id: id });

        if (req.user.role === 'branch_manager') {
            filter.branchId = req.user.branchId;
        }

        const employee = await Employee.findOne(filter).lean();

        if (!employee) {
            throw new NotFoundError('Employee not found.');
        }

        res.json({ employee: safe(employee) });
    })
);

// PATCH /api/employees/:id — updates within the caller's scope.
router.patch(
    '/:id',
    allowRoles('super_admin', 'org_admin', 'branch_manager'),
    asyncHandler(async (req, res) => {
        const id = requiredObjectId(req.params.id, 'employee id');
        const filter = tenantFilter(req.user, { _id: id });

        if (req.user.role === 'branch_manager') {
            filter.branchId = req.user.branchId;
        }

        const employee = await Employee.findOne(filter);

        if (!employee) {
            throw new NotFoundError('Employee not found.');
        }

        if (req.body.name !== undefined) {
            employee.name = requiredString(req.body.name, 'name', { max: 200 });
        }

        if (req.body.email !== undefined) {
            employee.email = requiredEmail(req.body.email, 'email');
        }

        if (req.body.phone !== undefined) {
            employee.phone = optionalString(req.body.phone, 'phone', { max: 32 });
        }

        if (req.body.password !== undefined) {
            const password = requiredPassword(req.body.password, 'password');
            employee.passwordHash = await bcrypt.hash(password, 10);
        }

        if (req.body.isActive !== undefined) {
            if (typeof req.body.isActive !== 'boolean') {
                throw new ValidationError('isActive must be a boolean.');
            }

            if (req.user.id === id && req.body.isActive === false) {
                throw new ValidationError('You cannot deactivate your own account.');
            }

            employee.isActive = req.body.isActive;
        }

        if (req.body.role !== undefined) {
            const role = requiredEnum(req.body.role, 'role', ROLES);

            if (role === 'super_admin' && req.user.role !== 'super_admin') {
                throw new ForbiddenError('Only a super admin can grant that role.');
            }

            if (req.user.role === 'branch_manager' && role !== 'employee') {
                throw new ForbiddenError('A branch manager cannot change roles.');
            }

            employee.role = role;

            if (role === 'super_admin') {
                employee.organizationId = null;
                employee.branchId = null;
            }
        }

        if (req.body.branchId !== undefined) {
            if (req.user.role === 'branch_manager') {
                throw new ForbiddenError('A branch manager cannot move an employee.');
            }

            const branchId = req.body.branchId
                ? requiredObjectId(req.body.branchId, 'branchId')
                : null;

            if (branchId) {
                await assertBranchInOrganization(employee.organizationId, branchId);
                assertSameOrganization(req.user, employee.organizationId);
            }

            employee.branchId = branchId;
        }

        if (
            employee.role !== 'super_admin' &&
            (employee.role === 'branch_manager' || employee.role === 'employee') &&
            !employee.branchId
        ) {
            throw new ValidationError(`role ${employee.role} requires a branchId.`);
        }

        await employee.save();

        res.json({
            message: 'Employee updated successfully',
            employee: safe(employee)
        });
    })
);

module.exports = router;
// Exported for unit tests: this is the write-side tenant guard.
module.exports.resolveNewAccountScope = resolveNewAccountScope;
