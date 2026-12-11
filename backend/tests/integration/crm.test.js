// Critical CRM flows over real HTTP and a disposable MongoDB.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

const {
    startHarness,
    listen,
    stopServer,
    makeClient,
    TEST_PASSWORD
} = require('./helpers/harness');

const context = {};

describe('MY CONNECT CRM integration', () => {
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
        const AuditLog = require('../../models/AuditLog');
        const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
        context.AuditLog = AuditLog;

        context.orgA = await Organization.create({ code: 'CRM_A', name: 'CRM A' });
        context.orgB = await Organization.create({ code: 'CRM_B', name: 'CRM B' });
        context.branchA = await Branch.create({
            organizationId: context.orgA._id,
            branchId: 'HQ',
            branchName: 'CRM A HQ',
            city: 'Mumbai'
        });
        context.branchB = await Branch.create({
            organizationId: context.orgB._id,
            branchId: 'HQ',
            branchName: 'CRM B HQ',
            city: 'Delhi'
        });
        context.adminA = await Employee.create({
            employeeId: 'CRMADMINA',
            name: 'CRM Admin A',
            passwordHash,
            role: 'org_admin',
            organizationId: context.orgA._id
        });
        context.employeeA = await Employee.create({
            employeeId: 'CRMEMP A',
            name: 'CRM Employee A',
            passwordHash,
            role: 'employee',
            organizationId: context.orgA._id,
            branchId: context.branchA._id
        });
        context.adminB = await Employee.create({
            employeeId: 'CRMADMINB',
            name: 'CRM Admin B',
            passwordHash,
            role: 'org_admin',
            organizationId: context.orgB._id
        });
        context.customerB = await Customer.create({
            organizationId: context.orgB._id,
            branchId: context.branchB._id,
            name: 'Tenant B Customer',
            phone: '+919000000002',
            ownerEmployeeId: null
        });

        const login = async (employeeId, organizationCode) => {
            const response = await api('POST', '/api/auth/login', {
                body: { employeeId, password: TEST_PASSWORD, organizationCode }
            });
            assert.equal(response.status, 200, JSON.stringify(response.body));
            return response.body.token;
        };

        context.adminToken = await login('CRMADMINA', 'CRM_A');
        context.employeeToken = await login('CRMEMP A', 'CRM_A');
        context.adminBToken = await login('CRMADMINB', 'CRM_B');
    });

    after(async () => {
        if (server) await stopServer(server);
        await harness.mongoose.disconnect();
        await harness.mongo.stop();
    });

    it('creates, searches, paginates, updates and deactivates customers', async () => {
        const created = await api('POST', '/api/customers', {
            token: context.adminToken,
            body: {
                branchId: String(context.branchA._id),
                ownerEmployeeId: String(context.employeeA._id),
                name: 'Acme Customer',
                phone: '+919000000001',
                email: 'acme@example.test'
            }
        });
        assert.equal(created.status, 201, JSON.stringify(created.body));
        context.customerId = created.body.customer._id;
        assert.equal(created.body.customer.organizationId, String(context.orgA._id));

        const search = await api('GET', '/api/customers?search=acme&page=1&limit=1', {
            token: context.adminToken
        });
        assert.equal(search.status, 200);
        assert.equal(search.body.customers.length, 1);
        assert.equal(search.body.pagination.pages, 1);

        const updated = await api('PATCH', `/api/customers/${context.customerId}`, {
            token: context.adminToken,
            body: { name: 'Acme Customer Updated' }
        });
        assert.equal(updated.status, 200);
        assert.equal(updated.body.customer.name, 'Acme Customer Updated');

        const duplicate = await api('POST', '/api/customers', {
            token: context.adminToken,
            body: {
                branchId: String(context.branchA._id),
                name: 'Duplicate Phone',
                phone: '+919000000001'
            }
        });
        assert.equal(duplicate.status, 409);

        const deactivated = await api('DELETE', `/api/customers/${context.customerId}`, {
            token: context.adminToken
        });
        assert.equal(deactivated.status, 200);
        assert.equal(deactivated.body.customer.isActive, false);

        const auditCount = await context.AuditLog.countDocuments({
            organizationId: context.orgA._id,
            resource: 'Customer',
            resourceId: context.customerId
        });
        assert.equal(auditCount, 3);
    });

    it('creates, filters, assigns and updates leads with status validation', async () => {
        const customer = await api('POST', '/api/customers', {
            token: context.adminToken,
            body: {
                branchId: String(context.branchA._id),
                ownerEmployeeId: String(context.employeeA._id),
                name: 'Lead Customer',
                phone: '+919000000003'
            }
        });
        assert.equal(customer.status, 201);

        const created = await api('POST', '/api/leads', {
            token: context.adminToken,
            body: {
                branchId: String(context.branchA._id),
                customerId: customer.body.customer._id,
                title: 'Enterprise renewal',
                source: 'referral',
                priority: 'high'
            }
        });
        assert.equal(created.status, 201, JSON.stringify(created.body));
        context.leadId = created.body.lead._id;
        assert.equal(created.body.lead.status, 'new');
        assert.equal(created.body.lead.assignedTo, null);

        const assigned = await api('POST', `/api/leads/${context.leadId}/assign`, {
            token: context.adminToken,
            body: { assignedTo: String(context.employeeA._id) }
        });
        assert.equal(assigned.status, 200);
        assert.equal(assigned.body.lead.assignedTo, String(context.employeeA._id));
        assert.equal(assigned.body.lead.assignmentHistory.length, 1);

        const employeeList = await api('GET', '/api/leads?status=new&priority=high', {
            token: context.employeeToken
        });
        assert.equal(employeeList.status, 200);
        assert.equal(employeeList.body.leads.length, 1);

        const invalidLost = await api('PATCH', `/api/leads/${context.leadId}`, {
            token: context.employeeToken,
            body: { status: 'lost' }
        });
        assert.equal(invalidLost.status, 400);

        const won = await api('PATCH', `/api/leads/${context.leadId}`, {
            token: context.employeeToken,
            body: { status: 'won' }
        });
        assert.equal(won.status, 200);
        assert.equal(won.body.lead.status, 'won');
    });

    it('schedules, lists and completes follow-ups for assigned employees', async () => {
        const scheduledAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
        const created = await api('POST', '/api/follow-ups', {
            token: context.employeeToken,
            body: {
                leadId: context.leadId,
                scheduledAt,
                channel: 'call',
                subject: 'Renewal follow-up'
            }
        });
        assert.equal(created.status, 201, JSON.stringify(created.body));
        context.followUpId = created.body.followUp._id;
        assert.equal(created.body.followUp.status, 'scheduled');

        const list = await api('GET', '/api/follow-ups?status=scheduled', {
            token: context.employeeToken
        });
        assert.equal(list.status, 200);
        assert.equal(list.body.followUps.length, 1);

        const completed = await api('PATCH', `/api/follow-ups/${context.followUpId}`, {
            token: context.employeeToken,
            body: { status: 'completed', outcome: 'Customer requested a proposal.' }
        });
        assert.equal(completed.status, 200);
        assert.equal(completed.body.followUp.status, 'completed');
        assert.ok(completed.body.followUp.completedAt);
    });

    it('keeps CRM records isolated across organizations', async () => {
        const crossCustomer = await api('GET', `/api/customers/${context.customerB._id}`, {
            token: context.adminToken
        });
        assert.equal(crossCustomer.status, 404);

        const crossLead = await api('GET', `/api/leads/${context.leadId}`, {
            token: context.adminBToken
        });
        assert.equal(crossLead.status, 404);

        const crossList = await api('GET', '/api/customers', {
            token: context.adminBToken
        });
        assert.equal(crossList.status, 200);
        assert.equal(crossList.body.customers.length, 1);
        assert.equal(crossList.body.customers[0].organizationId, String(context.orgB._id));
    });
});
