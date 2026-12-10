const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { io: connectSocket } = require('socket.io-client');
const { startHarness, listen, stopServer, makeClient, TEST_PASSWORD } = require('./helpers/harness');
const { signAccessToken } = require('../../utils/tokens');
const realtime = require('../../services/realtime');

const context = {};

describe('MY CONNECT realtime integration', () => {
    let harness;
    let server;
    let api;
    let httpServer;

    before(async () => {
        harness = await startHarness();
        const started = await listen(harness.createApp({ config: harness.config }));
        server = started.server;
        api = makeClient(started.baseUrl);
        httpServer = server;
        realtime.initialize(httpServer, { corsOrigins: [] });

        const Organization = require('../../models/Organization');
        const Branch = require('../../models/Branch');
        const Employee = require('../../models/Employee');
        const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
        context.orgA = await Organization.create({ code: 'RT_A', name: 'Realtime A' });
        context.orgB = await Organization.create({ code: 'RT_B', name: 'Realtime B' });
        context.branchA = await Branch.create({ organizationId: context.orgA._id, branchId: 'HQ', branchName: 'HQ', city: 'Mumbai' });
        context.branchB = await Branch.create({ organizationId: context.orgA._id, branchId: 'BR2', branchName: 'Branch 2', city: 'Delhi' });
        context.admin = await Employee.create({ employeeId: 'RTADMIN', name: 'Realtime Admin', passwordHash, role: 'org_admin', organizationId: context.orgA._id });
        context.manager = await Employee.create({ employeeId: 'RTMANAGER', name: 'Realtime Manager', passwordHash, role: 'branch_manager', organizationId: context.orgA._id, branchId: context.branchA._id });
        context.employee = await Employee.create({ employeeId: 'RTEMP', name: 'Realtime Employee', passwordHash, role: 'employee', organizationId: context.orgA._id, branchId: context.branchA._id });
        context.otherEmployee = await Employee.create({ employeeId: 'RTEMP2', name: 'Other Employee', passwordHash, role: 'employee', organizationId: context.orgA._id, branchId: context.branchB._id });
        context.adminToken = signAccessToken(context.admin, { config: harness.config });
        context.managerToken = signAccessToken(context.manager, { config: harness.config });
        context.employeeToken = signAccessToken(context.employee, { config: harness.config });
        context.otherToken = signAccessToken(context.otherEmployee, { config: harness.config });
    });

    after(async () => {
        await realtime.close();
        if (server) await stopServer(server);
        await harness.mongoose.disconnect();
        await harness.mongo.stop();
    });

    function socket(token) {
        return connectSocket(`http://127.0.0.1:${httpServer.address().port}`, {
            auth: { token },
            transports: ['websocket'],
            reconnection: false
        });
    }

    function waitFor(socketInstance, event, timeout = 3000) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeout);
            socketInstance.once(event, (payload) => { clearTimeout(timer); resolve(payload); });
        });
    }

    it('rejects missing and invalid tokens and authenticates valid employees', async () => {
        const missing = socket('');
        const missingError = await waitFor(missing, 'connect_error');
        assert.equal(missingError.data.code, 'TOKEN_REQUIRED');
        missing.close();

        const invalid = socket('not-a-token');
        const invalidError = await waitFor(invalid, 'connect_error');
        assert.ok(['INVALID_TOKEN', 'TOKEN_REQUIRED'].includes(invalidError.data.code));
        invalid.close();

        const valid = socket(context.employeeToken);
        await waitFor(valid, 'connect');
        assert.equal(valid.connected, true);
        valid.close();
    });

    it('derives room access from role and isolates branch employee rooms', async () => {
        const manager = socket(context.managerToken);
        const employee = socket(context.employeeToken);
        const other = socket(context.otherToken);
        try {
            await Promise.all([waitFor(manager, 'connect'), waitFor(employee, 'connect'), waitFor(other, 'connect')]);
            const managerServerSocket = realtime.getIO().sockets.sockets.get(manager.id);
            const employeeServerSocket = realtime.getIO().sockets.sockets.get(employee.id);
            const otherServerSocket = realtime.getIO().sockets.sockets.get(other.id);
            assert.equal(managerServerSocket.rooms.has(`branch:${context.branchA._id}`), true);
            assert.equal(employeeServerSocket.rooms.has(`branch:${context.branchA._id}`), false);
            assert.equal(employeeServerSocket.rooms.has(`employee:${context.employee._id}`), true);
            assert.equal(otherServerSocket.rooms.has(`employee:${context.employee._id}`), false);
            const result = await new Promise((resolve) => employee.emit('workspace:join', String(context.orgB._id), resolve));
            assert.equal(result.code, 'ROOM_FORBIDDEN');
        } finally {
            manager.close(); employee.close(); other.close();
        }
    });

    it('emits CRM updates only after the persisted HTTP operation', async () => {
        const manager = socket(context.managerToken);
        await waitFor(manager, 'connect');
        const Customer = require('../../models/Customer');
        const customer = await Customer.create({ organizationId: context.orgA._id, branchId: context.branchA._id, name: 'Realtime Customer', phone: '+910000000099' });
        const event = waitFor(manager, 'customer:updated');
        const update = await api('PATCH', `/api/customers/${customer._id}`, { token: context.adminToken, body: { name: 'Realtime Customer Updated' } });
        assert.equal(update.status, 200);
        const payload = await event;
        assert.equal(payload.customer.name, 'Realtime Customer Updated');
        manager.close();
    });

    it('removes a disconnected socket from the server connection set', async () => {
        const employee = socket(context.employeeToken);
        await waitFor(employee, 'connect');
        const socketId = employee.id;
        employee.close();
        await new Promise((resolve) => setTimeout(resolve, 50));
        assert.equal(realtime.getIO().sockets.sockets.has(socketId), false);
    });
});
