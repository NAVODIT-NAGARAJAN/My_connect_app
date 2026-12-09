/**
 * Bootstraps the first central super admin.
 *
 * Usage:
 *   node scripts/bootstrap.js --employeeId ADMIN001 --password "..." \
 *     [--name "Central Admin"] [--email admin@example.com]
 *
 * The account has organizationId = null, so it can create organizations,
 * branches and organization admins from the central dashboard.
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Employee = require('../models/Employee');

function readArg(name, fallback) {
    const index = process.argv.indexOf(`--${name}`);
    if (index === -1) {
        return fallback;
    }
    return process.argv[index + 1];
}

async function main() {
    const employeeId = readArg('employeeId', 'ADMIN001').toUpperCase();
    const password = readArg('password', process.env.BOOTSTRAP_ADMIN_PASSWORD);
    const name = readArg('name', 'Central Administrator');
    const email = readArg('email');

    if (!password || password.length < 8) {
        throw new Error('Provide --password (min 8 characters) or BOOTSTRAP_ADMIN_PASSWORD.');
    }

    if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is not set.');
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const existing = await Employee.findOne({
        organizationId: null,
        employeeId
    });

    if (existing) {
        console.log(`Super admin ${employeeId} already exists. No change made.`);
        return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await Employee.create({
        employeeId,
        name,
        email,
        passwordHash,
        role: 'super_admin',
        organizationId: null,
        branchId: null
    });

    console.log(`Super admin ${employeeId} created.`);
}

main()
    .catch((error) => {
        console.error('Bootstrap failed:', error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
