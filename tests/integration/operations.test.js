const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { startHarness, listen, stopServer, makeClient, TEST_PASSWORD } = require('./helpers/harness');
const { signAccessToken } = require('../../utils/tokens');

const context = {};

describe('MY CONNECT operations integration', () => {
    let harness;
    let server;
    let api;

    before(async () => {
        harness = await startHarness();
        const started = await listen(harness.createApp({ config: harness.config }));
        server = started.server;
        api = makeClient(started.baseUrl);

        const Organization = require('../../models/Organization');
        const Branch = require('../../models/Branch');
        const Employee = require('../../models/Employee');
        const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

        context.org = await Organization.create({ code: 'OPS_A', name: 'Operations A' });
        context.branch = await Branch.create({ organizationId: context.org._id, branchId: 'HQ', branchName: 'HQ', city: 'Mumbai' });
        context.admin = await Employee.create({ employeeId: 'OPSADMIN', name: 'Ops Admin', passwordHash, role: 'org_admin', organizationId: context.org._id });
        context.employee = await Employee.create({ employeeId: 'OPSEMP', name: 'Ops Employee', passwordHash, role: 'employee', organizationId: context.org._id, branchId: context.branch._id });
        context.adminToken = signAccessToken(context.admin, { config: harness.config });
        context.employeeToken = signAccessToken(context.employee, { config: harness.config });
    });

    after(async () => {
        if (server) await stopServer(server);
        await harness.mongoose.disconnect();
        await harness.mongo.stop();
    });

    it('returns an operations summary to administrators only', async () => {
        const response = await api('GET', '/api/operations/status', { token: context.adminToken });
        assert.equal(response.status, 200);
        assert.equal(response.body.database, 'connected');
        assert.equal(typeof response.body.uptimeSeconds, 'number');
        assert.equal(typeof response.body.realtime.connections, 'number');
        assert.equal(response.body.jobs.followUpReminders.intervalMs > 0, true);
        assert.equal(response.body.recordingStorage.signedConfigured, false);
        assert.equal(response.body.recordingStorage.publicBaseConfigured, false);
        assert.ok(response.body.generatedAt);

        const denied = await api('GET', '/api/operations/status', { token: context.employeeToken });
        assert.equal(denied.status, 403);

        const unauthenticated = await api('GET', '/api/operations/status');
        assert.equal(unauthenticated.status, 401);
    });

    it('keeps the public health endpoint free of configuration details', async () => {
        const response = await api('GET', '/health');
        assert.equal(response.status, 200);
        assert.equal(response.body.database, 'connected');
        assert.equal('mongodbUri' in response.body, false);
        assert.equal('recordingStorage' in response.body, false);
        assert.equal(typeof response.body.memory.rssMb, 'number');
    });
});
