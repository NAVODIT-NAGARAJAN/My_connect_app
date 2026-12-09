// Verifies scripts/migrateTenant.js against a real, disposable MongoDB.
// This database holds only synthetic legacy documents created by this test.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { startHarness, runScript, ROOT } = require('./helpers/harness');

const ORG_CODE = 'MIGTEST';

describe('tenant migration script', () => {
    let harness;
    let db;
    let mongoose;
    let backupDir;
    let legacySnapshot;

    before(async () => {
        harness = await startHarness();
        mongoose = harness.mongoose;
        db = mongoose.connection.db;
        backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'myconnect-migration-'));

        // Synthetic pre-multi-tenant data, written without the new schema.
        await db.collection('branches').insertMany([
            {
                branchId: 'OLD1',
                branchName: 'Legacy Branch',
                city: 'Chennai',
                state: 'TN',
                isActive: true,
                createdAt: new Date('2025-01-01'),
                updatedAt: new Date('2025-01-01')
            }
        ]);

        await db.collection('employees').insertMany([
            {
                employeeId: 'LEG1',
                name: 'Legacy Employee',
                email: 'legacy@example.test',
                passwordHash: 'legacy-hash',
                role: 'employee',
                isActive: true,
                createdAt: new Date('2025-01-01'),
                updatedAt: new Date('2025-01-01')
            },
            {
                employeeId: 'LEGADMIN',
                name: 'Legacy Super Admin',
                passwordHash: 'legacy-admin-hash',
                role: 'super_admin',
                isActive: true,
                createdAt: new Date('2025-01-02'),
                updatedAt: new Date('2025-01-02')
            }
        ]);

        // The indexes the old schema created.
        await db
            .collection('employees')
            .createIndex({ employeeId: 1 }, { unique: true, name: 'employeeId_1' });
        await db
            .collection('branches')
            .createIndex({ branchId: 1 }, { unique: true, name: 'branchId_1' });

        legacySnapshot = await db.collection('employees').find().toArray();
    });

    after(async () => {
        await mongoose.disconnect();
        await harness.mongo.stop();
        fs.rmSync(backupDir, { recursive: true, force: true });
    });

    const args = ['--organizationCode', ORG_CODE, '--branchCode', 'HQ', '--city', 'Chennai'];

    it('dry run reports the work and writes nothing', async () => {
        const result = await runScript('scripts/migrateTenant.js', [
            '--dryRun',
            ...args,
            '--backupDir', backupDir
        ]);

        assert.equal(result.code, 0, result.stderr);
        assert.match(result.stdout, /Mode: DRY RUN/);
        assert.match(result.stdout, /branches without organization : 1/);
        assert.match(result.stdout, /employees without organization: 1/);
        assert.match(result.stdout, /super_admin accounts \(kept central\): 1/);
        assert.match(result.stdout, /\[dryRun\] No changes written\./);

        assert.equal(await db.collection('organizations').countDocuments(), 0);
        assert.equal(await db.collection('branches').countDocuments({ organizationId: { $exists: true } }), 0);
        assert.equal(await db.collection('employees').countDocuments({ organizationId: { $exists: true } }), 0);

        const backups = fs.readdirSync(backupDir);
        assert.equal(backups.length, 0, 'dry run must not write a backup file');
    });

    it('applies the migration with a backup and keeps every original value', async () => {
        const result = await runScript('scripts/migrateTenant.js', [
            ...args,
            '--backupDir', backupDir
        ]);

        assert.equal(result.code, 0, result.stderr);
        assert.match(result.stdout, /Backup written:/);
        assert.match(result.stdout, /Branches updated         : 1/);
        assert.match(result.stdout, /Employees updated        : 1/);
        assert.match(result.stdout, /Employees given branch   : 1/);
        assert.match(result.stdout, /all branches and employees are now scoped/);

        const backupFiles = fs.readdirSync(backupDir);
        assert.equal(backupFiles.length, 1);

        const backup = JSON.parse(
            fs.readFileSync(path.join(backupDir, backupFiles[0]), 'utf8')
        );
        assert.ok(backup.collections.employees.length >= 2);
        assert.ok(backup.collections.branches.length >= 1);

        const organization = await db.collection('organizations').findOne({ code: ORG_CODE });
        assert.ok(organization);
        assert.equal(await db.collection('organizations').countDocuments(), 1);

        const branch = await db.collection('branches').findOne({ branchId: 'HQ' });
        assert.ok(branch);
        assert.equal(String(branch.organizationId), String(organization._id));

        const legacyBranch = await db.collection('branches').findOne({ branchId: 'OLD1' });
        assert.equal(String(legacyBranch.organizationId), String(organization._id));
        assert.equal(legacyBranch.branchName, 'Legacy Branch');
        assert.equal(legacyBranch.city, 'Chennai');

        const legacyEmployee = await db.collection('employees').findOne({ employeeId: 'LEG1' });
        assert.equal(String(legacyEmployee.organizationId), String(organization._id));
        assert.equal(String(legacyEmployee.branchId), String(branch._id));
        // Nothing else changed.
        assert.equal(legacyEmployee.name, 'Legacy Employee');
        assert.equal(legacyEmployee.passwordHash, 'legacy-hash');
        assert.equal(legacyEmployee.role, 'employee');

        // A central super admin keeps no tenant link. The script does not add
        // the field to documents it does not need to change.
        const superAdmin = await db.collection('employees').findOne({ employeeId: 'LEGADMIN' });
        assert.equal(superAdmin.organizationId ?? null, null);
        assert.equal(superAdmin.branchId ?? null, null);
    });

    it('is idempotent: a second run changes nothing', async () => {
        const beforeCounts = {
            organizations: await db.collection('organizations').countDocuments(),
            branches: await db.collection('branches').countDocuments(),
            employees: await db.collection('employees').countDocuments()
        };

        const second = await runScript('scripts/migrateTenant.js', [
            ...args,
            '--backupDir', backupDir
        ]);

        assert.equal(second.code, 0, second.stderr);
        assert.match(second.stdout, /Organization MIGTEST already exists/);
        assert.match(second.stdout, /Branch HQ already exists/);
        assert.match(second.stdout, /Branches updated         : 0/);
        assert.match(second.stdout, /Employees updated        : 0/);
        assert.match(second.stdout, /Employees given branch   : 0/);

        assert.deepEqual(
            {
                organizations: await db.collection('organizations').countDocuments(),
                branches: await db.collection('branches').countDocuments(),
                employees: await db.collection('employees').countDocuments()
            },
            beforeCounts
        );
    });

    it('replaces the old global indexes with tenant compound indexes', async () => {
        const employeeIndexes = await db.collection('employees').indexes();
        const branchIndexes = await db.collection('branches').indexes();

        const employeeNames = employeeIndexes.map((index) => index.name);
        const branchNames = branchIndexes.map((index) => index.name);

        assert.ok(!employeeNames.includes('employeeId_1'), 'old employee index must be gone');
        assert.ok(!branchNames.includes('branchId_1'), 'old branch index must be gone');
        assert.ok(employeeNames.includes('organizationId_1_employeeId_1'));
        assert.ok(branchNames.includes('organizationId_1_branchId_1'));

        // The new compound index allows the same code in another organization.
        await db.collection('employees').insertOne({
            organizationId: new (require('mongoose').Types.ObjectId)(),
            branchId: new (require('mongoose').Types.ObjectId)(),
            employeeId: 'LEG1',
            name: 'Same code, other tenant',
            passwordHash: 'x',
            role: 'employee',
            isActive: true
        });

        const duplicates = await db
            .collection('employees')
            .countDocuments({ employeeId: 'LEG1' });
        assert.equal(duplicates, 2);
    });
});
