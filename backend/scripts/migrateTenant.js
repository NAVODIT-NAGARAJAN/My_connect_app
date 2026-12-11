/**
 * One-off migration: attach pre-multi-tenant data to an organization.
 *
 * Usage:
 *   node scripts/migrateTenant.js --dryRun
 *   node scripts/migrateTenant.js \
 *     --organizationCode MYCONNECT --organizationName "My Connect" \
 *     --branchCode HQ --branchName "Head Office" --city "Mumbai"
 *
 * Options:
 *   --dryRun           Report only. No write, no backup, no index change.
 *   --backupDir DIR    Where to write the JSON backup (default: backups).
 *   --skipBackup       Do not write a backup file. Not recommended.
 *
 * Steps:
 *  1. Find or create the organization (by code).
 *  2. Find or create the branch (by organization + branch code).
 *  3. Write a JSON backup of every document this run will change.
 *  4. Drop the old global unique indexes so the compound ones can build.
 *  5. Set organizationId on branches that have none.
 *  6. Set organizationId and branchId on employees that have none
 *     (super_admin accounts stay central).
 *  7. Create the indexes declared by the current schema.
 *
 * Only missing fields are filled. Existing values are never overwritten, so
 * re-running the script does nothing after the first successful run.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

const Organization = require('../models/Organization');
const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const { describeMongoTarget, mongoErrorHint } = require('../config/env');

function readArg(name, fallback) {
    const index = process.argv.indexOf(`--${name}`);
    if (index === -1) {
        return fallback;
    }
    return process.argv[index + 1];
}

const dryRun = process.argv.includes('--dryRun');
const skipBackup = process.argv.includes('--skipBackup');

const MISSING = { $in: [null, undefined] };
const BRANCH_FILTER = { organizationId: MISSING };
const EMPLOYEE_FILTER = { organizationId: MISSING, role: { $ne: 'super_admin' } };

const OLD_INDEXES = [
    { model: Employee, name: 'employeeId_1' },
    { model: Branch, name: 'branchId_1' }
];

function requireCode(value, field) {
    if (!/^[A-Z0-9_-]{2,32}$/.test(value)) {
        throw new Error(`${field} must be 2-32 characters: A-Z, 0-9, _ or -.`);
    }
    return value;
}

async function writeBackup(models) {
    const backupDir = path.resolve(readArg('backupDir', 'backups'));
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(backupDir, `tenant-migration-${stamp}.json`);

    const payload = {
        createdAt: new Date().toISOString(),
        database: mongoose.connection.name,
        collections: {}
    };

    for (const model of models) {
        payload.collections[model.collection.name] = await model.find().lean();
    }

    fs.mkdirSync(backupDir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(payload, null, 2), 'utf8');

    return { file, counts: Object.fromEntries(
        Object.entries(payload.collections).map(([name, docs]) => [name, docs.length])
    ) };
}

async function dropOldIndexes({ write }) {
    for (const entry of OLD_INDEXES) {
        const existing = await entry.model.collection.indexes().catch(() => []);
        const found = existing.some((index) => index.name === entry.name);

        if (!found) {
            console.log(`  old index ${entry.name}: not present`);
            continue;
        }

        if (!write) {
            console.log(`  [dryRun] would drop old index ${entry.name}`);
            continue;
        }

        await entry.model.collection.dropIndex(entry.name);
        console.log(`  dropped old index ${entry.name}`);
    }
}

async function main() {
    const organizationCode = requireCode(
        readArg('organizationCode', 'MYCONNECT').toUpperCase(),
        'organizationCode'
    );
    const organizationName = readArg('organizationName', 'My Connect');
    const branchCode = requireCode(
        readArg('branchCode', 'HQ').toUpperCase(),
        'branchCode'
    );
    const branchName = readArg('branchName', 'Head Office');
    const city = readArg('city', 'Unknown');

    if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is not set.');
    }

    console.log(`Target database: ${describeMongoTarget(process.env.MONGODB_URI)}`);
    console.log(`Mode: ${dryRun ? 'DRY RUN (no writes)' : 'WRITE'}`);

    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000
        });
    } catch (error) {
        throw new Error(`${error.message}\nHint: ${mongoErrorHint(error)}`);
    }

    console.log(`Connected to database "${mongoose.connection.name}"`);

    let organization = await Organization.findOne({ code: organizationCode });

    if (!organization) {
        console.log(
            `${dryRun ? '[dryRun] Would create' : 'Creating'} organization ${organizationCode}`
        );

        if (!dryRun) {
            organization = await Organization.create({
                code: organizationCode,
                name: organizationName
            });
        }
    } else {
        console.log(`Organization ${organizationCode} already exists (${organization._id})`);
    }

    let branch = organization
        ? await Branch.findOne({
              organizationId: organization._id,
              branchId: branchCode
          })
        : null;

    if (organization && !branch) {
        console.log(
            `${dryRun ? '[dryRun] Would create' : 'Creating'} branch ${branchCode}`
        );

        if (!dryRun) {
            branch = await Branch.create({
                organizationId: organization._id,
                branchId: branchCode,
                branchName,
                city
            });
        }
    } else if (branch) {
        console.log(`Branch ${branchCode} already exists (${branch._id})`);
    }

    const branchCount = await Branch.countDocuments(BRANCH_FILTER);
    const employeeCount = await Employee.countDocuments(EMPLOYEE_FILTER);
    const employeeWithoutBranch = await Employee.countDocuments({
        ...EMPLOYEE_FILTER,
        branchId: MISSING
    });
    const centralAdmins = await Employee.countDocuments({ role: 'super_admin' });

    console.log('');
    console.log('Preflight:');
    console.log(`  branches without organization : ${branchCount}`);
    console.log(`  employees without organization: ${employeeCount}`);
    console.log(`    of which without branch     : ${employeeWithoutBranch}`);
    console.log(`  super_admin accounts (kept central): ${centralAdmins}`);
    console.log('');

    if (!organization) {
        // Dry run with no organization: report what would happen, then stop.
        console.log(
            '[dryRun] organization and branch would be created on a real run.'
        );
        console.log('[dryRun] No changes written.');
        return;
    }

    if (!dryRun && !skipBackup) {
        const backup = await writeBackup([Organization, Branch, Employee]);
        console.log(`Backup written: ${backup.file}`);
        console.log(`  documents: ${JSON.stringify(backup.counts)}`);
        console.log('');
    }

    console.log('Indexes:');
    await dropOldIndexes({ write: !dryRun });

    if (dryRun) {
        if (branchCount > 0) {
            console.log(
                `[dryRun] would set organizationId on ${branchCount} branches to ${organization._id}`
            );
        }
        if (employeeCount > 0) {
            console.log(
                `[dryRun] would set organizationId on ${employeeCount} employees to ${organization._id}`
            );
        }
        if (employeeWithoutBranch > 0) {
            console.log(
                `[dryRun] would set branchId on ${employeeWithoutBranch} employees`
            );
        }
        console.log('[dryRun] No changes written.');
        return;
    }

    // Only rows where the field is missing are touched.
    const branchResult = await Branch.updateMany(BRANCH_FILTER, {
        $set: { organizationId: organization._id }
    });

    const employeeResult = await Employee.updateMany(EMPLOYEE_FILTER, {
        $set: { organizationId: organization._id }
    });

    const branchAssign = await Employee.updateMany(
        { organizationId: organization._id, branchId: MISSING },
        { $set: { branchId: branch._id } }
    );

    console.log('');
    console.log(`Branches updated         : ${branchResult.modifiedCount}`);
    console.log(`Employees updated        : ${employeeResult.modifiedCount}`);
    console.log(`Employees given branch   : ${branchAssign.modifiedCount}`);

    // createIndexes only builds the declared indexes. Unlike syncIndexes it
    // never drops anything it does not know about.
    await Employee.createIndexes();
    await Branch.createIndexes();
    console.log('Schema indexes created.');

    const remainingBranches = await Branch.countDocuments(BRANCH_FILTER);
    const remainingEmployees = await Employee.countDocuments(EMPLOYEE_FILTER);

    if (remainingBranches !== 0 || remainingEmployees !== 0) {
        throw new Error(
            `Migration finished with ${remainingBranches} branches and ${remainingEmployees} employees still unscoped.`
        );
    }

    console.log('Verification: all branches and employees are now scoped.');
}

main()
    .catch((error) => {
        console.error('Migration failed:', error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect().catch(() => {});
    });
