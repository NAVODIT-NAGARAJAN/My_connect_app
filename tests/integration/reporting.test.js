const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { startHarness, listen, stopServer, makeClient, TEST_PASSWORD } = require('./helpers/harness');
const { signAccessToken } = require('../../utils/tokens');

const context = {};

describe('MY CONNECT reporting integration', () => {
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
        const Customer = require('../../models/Customer');
        const Lead = require('../../models/Lead');
        const CallLog = require('../../models/CallLog');
        const FollowUp = require('../../models/FollowUp');
        const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

        context.orgA = await Organization.create({ code: 'RP_A', name: 'Reporting A' });
        context.orgB = await Organization.create({ code: 'RP_B', name: 'Reporting B' });
        context.branchA = await Branch.create({ organizationId: context.orgA._id, branchId: 'HQ', branchName: 'HQ', city: 'Mumbai' });
        context.branchB = await Branch.create({ organizationId: context.orgB._id, branchId: 'HQ', branchName: 'HQ', city: 'Delhi' });

        context.admin = await Employee.create({ employeeId: 'RPADMIN', name: 'Reporting Admin', passwordHash, role: 'org_admin', organizationId: context.orgA._id });
        context.employee = await Employee.create({ employeeId: 'RPEMP', name: 'Reporting Employee', passwordHash, role: 'employee', organizationId: context.orgA._id, branchId: context.branchA._id });
        context.colleague = await Employee.create({ employeeId: 'RPEMP2', name: 'Reporting Colleague', passwordHash, role: 'employee', organizationId: context.orgA._id, branchId: context.branchA._id });
        context.superAdmin = await Employee.create({ employeeId: 'RPSUPER', name: 'Reporting Super', passwordHash, role: 'super_admin' });

        context.adminToken = signAccessToken(context.admin, { config: harness.config });
        context.employeeToken = signAccessToken(context.employee, { config: harness.config });
        context.superToken = signAccessToken(context.superAdmin, { config: harness.config });

        const now = new Date();
        const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
        const customerA = await Customer.create({ organizationId: context.orgA._id, branchId: context.branchA._id, name: 'Reporting Customer A', phone: '+910000000201', createdAt: day });
        const customerB = await Customer.create({ organizationId: context.orgB._id, branchId: context.branchB._id, name: 'Reporting Customer B', phone: '+910000000202', createdAt: day });

        await Lead.create([
            { organizationId: context.orgA._id, branchId: context.branchA._id, customerId: customerA._id, title: 'Own won lead', source: 'phone', status: 'won', priority: 'high', assignedTo: context.employee._id, createdBy: context.admin._id, createdAt: day },
            { organizationId: context.orgA._id, branchId: context.branchA._id, customerId: customerA._id, title: 'Colleague open lead', source: 'website', status: 'new', priority: 'low', assignedTo: context.colleague._id, createdBy: context.admin._id, createdAt: day },
            { organizationId: context.orgB._id, branchId: context.branchB._id, customerId: customerB._id, title: 'Other tenant lead', source: 'phone', status: 'won', priority: 'high', assignedTo: context.admin._id, createdBy: context.admin._id, createdAt: day }
        ]);

        await CallLog.create([
            {
                organizationId: context.orgA._id,
                branchId: context.branchA._id,
                employeeId: context.employee._id,
                provider: 'other',
                providerCallId: 'RP-CALL-1',
                direction: 'outgoing',
                status: 'completed',
                answeredAt: day,
                durationSeconds: 90,
                createdAt: day
            },
            {
                organizationId: context.orgA._id,
                branchId: context.branchA._id,
                employeeId: context.colleague._id,
                provider: 'other',
                providerCallId: 'RP-CALL-2',
                direction: 'incoming',
                status: 'missed',
                createdAt: day
            },
            {
                organizationId: context.orgB._id,
                branchId: context.branchB._id,
                employeeId: context.admin._id,
                provider: 'other',
                providerCallId: 'RP-CALL-3',
                direction: 'outgoing',
                status: 'completed',
                answeredAt: day,
                durationSeconds: 600,
                createdAt: day
            }
        ]);

        const lead = await Lead.findOne({ organizationId: context.orgA._id, title: 'Own won lead' });
        await FollowUp.create({
            organizationId: context.orgA._id,
            branchId: context.branchA._id,
            leadId: lead._id,
            customerId: customerA._id,
            assignedTo: context.employee._id,
            createdBy: context.admin._id,
            scheduledAt: day,
            channel: 'call',
            subject: 'Reporting follow-up',
            status: 'completed',
            completedAt: day
        });
    });

    after(async () => {
        if (server) await stopServer(server);
        await harness.mongoose.disconnect();
        await harness.mongo.stop();
    });

    it('returns tenant-scoped totals, breakdowns, daily calls, and performance', async () => {
        const response = await api('GET', `/api/reports/overview?organizationId=${context.orgB._id}`, { token: context.adminToken });
        assert.equal(response.status, 200);
        const { report } = response.body;
        assert.equal(report.organizationId, String(context.orgA._id));
        assert.equal(report.totals.customers, 1);
        assert.equal(report.totals.leads, 2);
        assert.equal(report.totals.openLeads, 1);
        assert.equal(report.totals.wonLeads, 1);
        assert.equal(report.totals.calls, 2);
        assert.equal(report.totals.answeredCalls, 1);
        assert.equal(report.totals.missedCalls, 1);
        assert.equal(report.totals.talkSeconds, 90);
        assert.deepEqual(report.leadsByStatus.sort((a, b) => a.status.localeCompare(b.status)), [
            { status: 'new', count: 1 },
            { status: 'won', count: 1 }
        ]);
        assert.equal(report.callsByDay.length, 1);
        assert.equal(report.callsByDay[0].calls, 2);
        assert.equal(report.callsByDay[0].answered, 1);
        assert.equal(report.callsByDay[0].talkSeconds, 90);

        const own = report.employeePerformance.find((item) => item.employeeId === String(context.employee._id));
        assert.ok(own);
        assert.equal(own.leadsWon, 1);
        assert.equal(own.followUpsCompleted, 1);
    });

    it('scopes an employee to their own assigned work', async () => {
        const response = await api('GET', '/api/reports/overview', { token: context.employeeToken });
        assert.equal(response.status, 200);
        const { report } = response.body;
        assert.equal(report.totals.leads, 1);
        assert.equal(report.totals.calls, 1);
        assert.equal(report.totals.talkSeconds, 90);
        assert.deepEqual(report.employeePerformance.map((item) => item.employeeId), [String(context.employee._id)]);
    });

    it('requires an organization for a super admin', async () => {
        const response = await api('GET', '/api/reports/overview', { token: context.superToken });
        assert.equal(response.status, 400);
        assert.match(response.body.message, /organizationId/);
    });
});
