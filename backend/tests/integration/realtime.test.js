const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { io: connectSocket } = require('socket.io-client');
const { startHarness, listen, stopServer, makeClient, TEST_PASSWORD } = require('./helpers/harness');
const { signAccessToken } = require('../../utils/tokens');
const realtime = require('../../services/realtime');
const { encrypt, hashWebhookSignature } = require('../../utils/crypto');
const followUpReminders = require('../../services/followUpReminders');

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

    it('keeps one organization from receiving another organization event', async () => {
        const admin = socket(context.adminToken);
        const outsider = socket(context.otherToken);
        try {
            await Promise.all([waitFor(admin, 'connect'), waitFor(outsider, 'connect')]);
            const outsiderServerSocket = realtime.getIO().sockets.sockets.get(outsider.id);
            assert.equal(outsiderServerSocket.rooms.has(`org:${context.orgA._id}`), false);

            const seenByOutsider = [];
            outsider.on('customer:updated', (payload) => seenByOutsider.push(payload));
            const seenByAdmin = waitFor(admin, 'customer:updated');

            const Customer = require('../../models/Customer');
            const customer = await Customer.create({ organizationId: context.orgA._id, branchId: context.branchA._id, name: 'Isolation Customer', phone: '+910000000088' });
            const update = await api('PATCH', `/api/customers/${customer._id}`, { token: context.adminToken, body: { name: 'Isolation Customer Renamed' } });
            assert.equal(update.status, 200);

            const payload = await seenByAdmin;
            assert.equal(payload.customer.name, 'Isolation Customer Renamed');
            await new Promise((resolve) => setTimeout(resolve, 150));
            assert.equal(seenByOutsider.length, 0);
        } finally {
            admin.close(); outsider.close();
        }
    });

    it('delivers an employee-addressed event only to that employee', async () => {
        const assignee = socket(context.employeeToken);
        const peer = socket(context.otherToken);
        try {
            await Promise.all([waitFor(assignee, 'connect'), waitFor(peer, 'connect')]);
            const seenByPeer = [];
            peer.on('lead:assigned', (payload) => seenByPeer.push(payload));
            const seenByAssignee = waitFor(assignee, 'lead:assigned');

            const Customer = require('../../models/Customer');
            const Lead = require('../../models/Lead');
            const customer = await Customer.create({ organizationId: context.orgA._id, branchId: context.branchA._id, name: 'Lead Customer', phone: '+910000000077' });
            const lead = await Lead.create({ organizationId: context.orgA._id, branchId: context.branchA._id, customerId: customer._id, title: 'Assignable lead', source: 'phone', createdBy: context.admin._id });
            const assignment = await api('POST', `/api/leads/${lead._id}/assign`, { token: context.adminToken, body: { assignedTo: String(context.employee._id) } });
            assert.equal(assignment.status, 200);

            const payload = await seenByAssignee;
            assert.equal(payload.lead.title, 'Assignable lead');
            await new Promise((resolve) => setTimeout(resolve, 150));
            assert.equal(seenByPeer.length, 0);
        } finally {
            assignee.close(); peer.close();
        }
    });

    it('reconnects with the same token after a dropped connection', async () => {
        const client = connectSocket(`http://127.0.0.1:${httpServer.address().port}`, {
            auth: { token: context.employeeToken },
            transports: ['websocket'],
            reconnection: true,
            reconnectionDelay: 50
        });
        try {
            await waitFor(client, 'connect');
            const firstId = client.id;
            client.io.engine.close();
            await waitFor(client, 'connect', 8000);
            assert.equal(client.connected, true);
            assert.notEqual(client.id, firstId);
        } finally {
            client.close();
        }
    });

    it('refuses a new connection and drops an open one once the account is inactive', async () => {
        const client = socket(context.employeeToken);
        try {
            await waitFor(client, 'connect');
            const Employee = require('../../models/Employee');
            await Employee.updateOne({ _id: context.employee._id }, { isActive: false });

            const rejected = socket(context.employeeToken);
            const rejection = await waitFor(rejected, 'connect_error');
            assert.equal(rejection.data.code, 'ACCOUNT_INACTIVE');
            rejected.close();

            const revoked = waitFor(client, 'session:revoked', 8000);
            const gone = waitFor(client, 'disconnect', 8000);
            await realtime.revalidateConnections();
            const notice = await revoked;
            assert.equal(notice.code, 'ACCOUNT_INACTIVE');
            await gone;
            assert.equal(client.connected, false);
        } finally {
            await require('../../models/Employee').updateOne({ _id: context.employee._id }, { isActive: true });
            client.close();
        }
    });

    it('propagates a verified telephony webhook as a call event', async () => {
        const secret = 'webhook-secret-for-realtime-test';
        const TelephonyConfig = require('../../models/TelephonyConfig');
        await TelephonyConfig.create({ organizationId: context.orgA._id, provider: 'other', webhookSecret: encrypt(secret), isEnabled: true });

        const admin = socket(context.adminToken);
        try {
            await waitFor(admin, 'connect');
            const incoming = waitFor(admin, 'call:ringing');
            const body = { providerCallId: 'CALL-RT-1', direction: 'incoming', status: 'ringing', from: '+910000000066', to: '+910000000055' };
            const raw = JSON.stringify(body);
            const response = await api('POST', `/api/telephony/webhooks/${context.orgA._id}/other`, {
                body,
                headers: { 'x-webhook-signature': hashWebhookSignature(raw, secret) }
            });
            assert.equal(response.status, 201);
            const payload = await incoming;
            assert.equal(payload.call.status, 'ringing');
            assert.equal(payload.call.direction, 'incoming');

            const repeated = [];
            admin.on('call:ringing', (event) => repeated.push(event));
            const again = await api('POST', `/api/telephony/webhooks/${context.orgA._id}/other`, {
                body,
                headers: { 'x-webhook-signature': hashWebhookSignature(raw, secret) }
            });
            assert.equal(again.status, 200);
            await new Promise((resolve) => setTimeout(resolve, 150));
            assert.equal(repeated.length, 0);
        } finally {
            admin.close();
        }
    });

    it('captures a provider recording from a completed webhook and ingests it privately', async () => {
        const http = require('node:http');
        const CallLog = require('../../models/CallLog');
        const TelephonyConfig = require('../../models/TelephonyConfig');
        const { ingestProviderRecording } = require('../../utils/recording');
        const secret = 'webhook-secret-for-recording-test';
        await TelephonyConfig.updateOne({ organizationId: context.orgA._id }, {
            provider: 'twilio',
            webhookSecret: encrypt(secret),
            credentials: encrypt(JSON.stringify({ accountSid: 'AC_TEST_SID', authToken: 'test-auth-token' })),
            isEnabled: true
        }, { upsert: true });

        // Local HTTP stub stands in for our public-read storage prefix.
        const stored = new Map();
        const storageServer = http.createServer((req, res) => {
            if (req.method === 'PUT') {
                const chunks = [];
                req.on('data', (chunk) => chunks.push(chunk));
                req.on('end', () => { stored.set(req.url, Buffer.concat(chunks)); res.statusCode = 200; res.end(); });
                return;
            }
            const body = stored.get(req.url);
            if (!body) { res.statusCode = 404; res.end(); return; }
            res.setHeader('content-type', 'audio/mpeg');
            res.end(body);
        });
        await new Promise((resolve) => storageServer.listen(0, '127.0.0.1', resolve));
        const storagePort = storageServer.address().port;
        const previousPublicBaseUrl = process.env.RECORDING_STORAGE_PUBLIC_BASE_URL;
        process.env.RECORDING_STORAGE_PUBLIC_BASE_URL = `http://127.0.0.1:${storagePort}`;

        const originalFetch = global.fetch;
        let seenAuth = null;
        global.fetch = async (url, options = {}) => {
            if (String(url).startsWith('https://api.twilio.com/')) {
                seenAuth = options.headers && options.headers.authorization;
                return new Response(Buffer.from('ingested-audio-bytes'), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
            }
            return originalFetch(url, options);
        };

        try {
            const recordingUrl = 'https://api.twilio.com/2010-04-01/Accounts/AC_TEST_SID/Recordings/RE_TEST.mp3';
            const body = { providerCallId: 'CALL-REC-1', direction: 'incoming', status: 'completed', from: '+910000000077', to: '+910000000055', RecordingUrl: recordingUrl, RecordingDuration: '42' };
            const raw = JSON.stringify(body);
            const response = await api('POST', `/api/telephony/webhooks/${context.orgA._id}/twilio`, {
                body,
                headers: { 'x-webhook-signature': hashWebhookSignature(raw, secret) }
            });
            assert.equal(response.status, 201);
            assert.equal('providerUrl' in response.body.call, false);
            assert.equal(JSON.stringify(response.body).includes('RE_TEST'), false);

            const meta = await api('GET', `/api/call-logs/${response.body.call.id}/recording/meta`, { token: context.adminToken });
            assert.equal(meta.status, 200);
            assert.equal(meta.body.recording.available, true);
            assert.equal(meta.body.recording.durationSeconds, 42);

            const callLog = await CallLog.findById(response.body.call.id);
            assert.equal(callLog.recording.providerUrl, recordingUrl);
            // The webhook ingests in the background when storage is configured;
            // confirm the recorded state matches whatever the webhook did.
            const storageKeyAfterWebhook = callLog.recording.storageKey;

            const config = { ...harness.config, recordingStorage: { ...harness.config.recordingStorage, publicBaseUrl: `http://127.0.0.1:${storagePort}` } };
            const storedNow = await ingestProviderRecording({ config, callLog, credentials: { accountSid: 'AC_TEST_SID', authToken: 'test-auth-token' } });
            // With storage configured, the webhook ingest already copied the
            // bytes, so the recording is keyed to our own object storage and
            // the provider URL stays private.
            assert.ok(callLog.recording.storageKey, 'the webhook ingest copied bytes into our storage');
            // A repeat ingest is a no-op: it must not re-fetch or duplicate.
            assert.equal(storedNow, false);
            assert.ok(seenAuth && seenAuth.startsWith('Basic '), 'provider credentials are used server-side only');

            const bytes = await fetch(`http://127.0.0.1:${httpServer.address().port}/api/call-logs/${callLog._id}/recording`, { headers: { authorization: `Bearer ${context.employeeToken}` } });
            // The call has no employee association, so the employee must be denied.
            assert.equal(bytes.status, 404);
            const adminBytes = await fetch(`http://127.0.0.1:${httpServer.address().port}/api/call-logs/${callLog._id}/recording`, { headers: { authorization: `Bearer ${context.adminToken}` } });
            assert.equal(adminBytes.status, 200);
            assert.equal(await adminBytes.text(), 'ingested-audio-bytes');
        } finally {
            global.fetch = originalFetch;
            if (previousPublicBaseUrl === undefined) delete process.env.RECORDING_STORAGE_PUBLIC_BASE_URL;
            else process.env.RECORDING_STORAGE_PUBLIC_BASE_URL = previousPublicBaseUrl;
            await new Promise((resolve) => storageServer.close(resolve));
        }
    });

    it('serves recording metadata and bytes without exposing the provider URL', async () => {
        const http = require('node:http');
        const CallLog = require('../../models/CallLog');
        const { storeRecordingBytes } = require('../../utils/recording');

        // A real local HTTP server stands in for a public-read object prefix:
        // bytes are stored and fetched over HTTP, never invented.
        const stored = new Map();
        const storageServer = http.createServer((req, res) => {
            if (req.method === 'PUT') {
                const chunks = [];
                req.on('data', (chunk) => chunks.push(chunk));
                req.on('end', () => {
                    stored.set(req.url, Buffer.concat(chunks));
                    res.statusCode = 200;
                    res.setHeader('etag', '"test-etag"');
                    res.end();
                });
                return;
            }
            const body = stored.get(req.url);
            if (!body) { res.statusCode = 404; res.end(); return; }
            res.setHeader('content-type', 'audio/mpeg');
            res.end(body);
        });
        await new Promise((resolve) => storageServer.listen(0, '127.0.0.1', resolve));
        const storagePort = storageServer.address().port;

        const previousPublicBaseUrl = process.env.RECORDING_STORAGE_PUBLIC_BASE_URL;
        process.env.RECORDING_STORAGE_PUBLIC_BASE_URL = `http://127.0.0.1:${storagePort}`;

        try {
            const config = { ...harness.config, recordingStorage: { ...harness.config.recordingStorage, publicBaseUrl: `http://127.0.0.1:${storagePort}` } };
            const callLog = await CallLog.create({
                organizationId: context.orgA._id,
                branchId: context.branchA._id,
                employeeId: context.employee._id,
                provider: 'other',
                providerCallId: 'REC-1',
                direction: 'incoming',
                status: 'completed',
                recording: { providerUrl: 'https://api.twilio.com/2010-04-01/Accounts/AC1/Recordings/RE1.mp3', durationSeconds: 12 }
            });
            await storeRecordingBytes({ config, callLog, body: Buffer.from('fake-but-opaque-audio'), contentType: 'audio/mpeg' });

            const meta = await api('GET', `/api/call-logs/${callLog._id}/recording/meta`, { token: context.employeeToken });
            assert.equal(meta.status, 200);
            assert.equal(meta.body.recording.available, true);
            assert.equal('providerUrl' in meta.body.recording, false);
            assert.equal('storageKey' in meta.body.recording, false);

            const bytes = await fetch(`http://127.0.0.1:${httpServer.address().port}/api/call-logs/${callLog._id}/recording`, { headers: { authorization: `Bearer ${context.employeeToken}` } });
            assert.equal(bytes.status, 200);
            assert.equal(bytes.headers.get('content-type'), 'audio/mpeg');
            assert.equal(await bytes.text(), 'fake-but-opaque-audio');

            const AuditLog = require('../../models/AuditLog');
            const audit = await AuditLog.findOne({ action: 'download', resource: 'CallLog', resourceId: callLog._id }).lean();
            assert.ok(audit, 'recording access is audited');

            // A provider URL alone must never be playable or redirected to:
            // bytes have to be copied into our own, server-keyed storage.
            const providerOnly = await CallLog.create({
                organizationId: context.orgA._id,
                branchId: context.branchA._id,
                employeeId: context.employee._id,
                provider: 'other',
                providerCallId: 'REC-2',
                direction: 'incoming',
                status: 'completed',
                recording: { providerUrl: 'https://api.twilio.com/2010-04-01/Accounts/AC1/Recordings/RE2.mp3' }
            });
            const providerMeta = await api('GET', `/api/call-logs/${providerOnly._id}/recording/meta`, { token: context.employeeToken });
            assert.equal(providerMeta.body.recording.available, true);
            const providerBytes = await api('GET', `/api/call-logs/${providerOnly._id}/recording`, { token: context.employeeToken });
            assert.equal(providerBytes.status, 404);
            assert.equal('url' in providerBytes.body, false);
            assert.equal('providerUrl' in providerBytes.body, false);

            const outsider = await api('GET', `/api/call-logs/${callLog._id}/recording/meta`, { token: context.otherToken });
            assert.equal(outsider.status, 404);
        } finally {
            if (previousPublicBaseUrl === undefined) delete process.env.RECORDING_STORAGE_PUBLIC_BASE_URL;
            else process.env.RECORDING_STORAGE_PUBLIC_BASE_URL = previousPublicBaseUrl;
            await new Promise((resolve) => storageServer.close(resolve));
        }
    });

    it('reminds exactly once for a follow-up that is due', async () => {
        const Customer = require('../../models/Customer');
        const Lead = require('../../models/Lead');
        const FollowUp = require('../../models/FollowUp');
        const customer = await Customer.create({ organizationId: context.orgA._id, branchId: context.branchA._id, name: 'Reminder Customer', phone: '+910000000044' });
        const lead = await Lead.create({ organizationId: context.orgA._id, branchId: context.branchA._id, customerId: customer._id, title: 'Reminder lead', source: 'phone', createdBy: context.admin._id, assignedTo: context.employee._id });
        const followUp = await FollowUp.create({ organizationId: context.orgA._id, branchId: context.branchA._id, leadId: lead._id, customerId: customer._id, assignedTo: context.employee._id, createdBy: context.admin._id, scheduledAt: new Date(Date.now() + 5 * 60 * 1000), channel: 'call', subject: 'Call back shortly' });

        const assignee = socket(context.employeeToken);
        try {
            await waitFor(assignee, 'connect');
            const reminded = waitFor(assignee, 'followup:reminder');
            const delivered = await followUpReminders.deliverDueReminders();
            assert.equal(delivered, 1);
            const payload = await reminded;
            assert.equal(payload.followUp.subject, 'Call back shortly');

            const again = await followUpReminders.deliverDueReminders();
            assert.equal(again, 0);
            const stored = await FollowUp.findById(followUp._id).lean();
            assert.ok(stored.reminderSentAt);
        } finally {
            assignee.close();
        }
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
