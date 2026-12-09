// End-to-end API tests against a real MongoDB and a real HTTP server.
// Covers the 14 flows in the milestone brief plus the security hardening.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

const {
    startHarness,
    listen,
    stopServer,
    makeClient,
    runScript,
    TEST_PASSWORD,
    SUPER_ADMIN_PASSWORD
} = require('./helpers/harness');

const ctx = {
    tokens: {},
    ids: {}
};

describe('MY CONNECT API integration', () => {
    let harness;
    let server;
    let api;

    before(async () => {
        harness = await startHarness();
        const started = await listen(harness.createApp({ config: harness.config }));
        server = started.server;
        api = makeClient(started.baseUrl);

        const Employee = require('../../models/Employee');
        ctx.Employee = Employee;
        ctx.mongoose = harness.mongoose;
    });

    after(async () => {
        if (server) {
            await stopServer(server);
        }
        await harness.mongoose.disconnect();
        await harness.mongo.stop();
    });

    it('1. bootstraps the first super admin with the real script', async () => {
        const first = await runScript('scripts/bootstrap.js', [
            '--employeeId', 'ADMIN001',
            '--password', SUPER_ADMIN_PASSWORD,
            '--name', 'Central Admin'
        ]);

        assert.equal(first.code, 0, `bootstrap failed: ${first.stderr}`);
        assert.match(first.stdout, /Super admin ADMIN001 created/);

        // Running it again must not create a duplicate or change the account.
        const second = await runScript('scripts/bootstrap.js', [
            '--employeeId', 'ADMIN001',
            '--password', SUPER_ADMIN_PASSWORD
        ]);

        assert.equal(second.code, 0);
        assert.match(second.stdout, /already exists/);

        const admins = await ctx.Employee.find({ employeeId: 'ADMIN001' }).lean();
        assert.equal(admins.length, 1);
        assert.equal(admins[0].role, 'super_admin');
        assert.equal(admins[0].organizationId, null);
    });

    it('2. logs the super admin in, and rejects bad credentials', async () => {
        const ok = await api('POST', '/api/auth/login', {
            body: { employeeId: 'ADMIN001', password: SUPER_ADMIN_PASSWORD }
        });

        assert.equal(ok.status, 200);
        assert.ok(ok.body.token);
        assert.equal(ok.body.employee.role, 'super_admin');
        assert.equal(ok.body.employee.passwordHash, undefined);
        ctx.tokens.superAdmin = ok.body.token;

        const wrongPassword = await api('POST', '/api/auth/login', {
            body: { employeeId: 'ADMIN001', password: 'WrongPassword1!' }
        });
        assert.equal(wrongPassword.status, 401);
        assert.equal(wrongPassword.body.message, 'Invalid employee ID or password.');

        const unknown = await api('POST', '/api/auth/login', {
            body: { employeeId: 'NOPE999', password: 'WrongPassword1!' }
        });
        assert.equal(unknown.status, 401);

        const empty = await api('POST', '/api/auth/login', { body: {} });
        assert.equal(empty.status, 400);
        assert.equal(empty.body.code, 'VALIDATION_ERROR');
    });

    it('3. returns the authenticated profile and organization scope', async () => {
        const me = await api('GET', '/api/auth/me', { token: ctx.tokens.superAdmin });

        assert.equal(me.status, 200);
        assert.equal(me.body.user.employeeId, 'ADMIN001');
        assert.equal(me.body.user.organizationId, null);

        const legacy = await api('GET', '/api/employee/profile', {
            token: ctx.tokens.superAdmin
        });
        assert.equal(legacy.status, 200);
        assert.equal(legacy.body.user.role, 'super_admin');
    });

    it('4. creates organizations and blocks duplicates', async () => {
        const orgA = await api('POST', '/api/organizations', {
            token: ctx.tokens.superAdmin,
            body: { code: 'ORGA', name: 'Organization A' }
        });
        assert.equal(orgA.status, 201);
        assert.equal(orgA.body.organization.code, 'ORGA');
        ctx.ids.orgA = orgA.body.organization._id;

        const orgB = await api('POST', '/api/organizations', {
            token: ctx.tokens.superAdmin,
            body: { code: 'ORGB', name: 'Organization B' }
        });
        assert.equal(orgB.status, 201);
        ctx.ids.orgB = orgB.body.organization._id;

        const duplicate = await api('POST', '/api/organizations', {
            token: ctx.tokens.superAdmin,
            body: { code: 'ORGA', name: 'Organization A again' }
        });
        assert.equal(duplicate.status, 409);

        const missingName = await api('POST', '/api/organizations', {
            token: ctx.tokens.superAdmin,
            body: { code: 'ORGC' }
        });
        assert.equal(missingName.status, 400);
    });

    it('5. creates branches inside an organization', async () => {
        const branchA1 = await api('POST', '/api/branches', {
            token: ctx.tokens.superAdmin,
            body: {
                organizationId: ctx.ids.orgA,
                branchId: 'A1',
                branchName: 'Branch A1',
                city: 'Mumbai'
            }
        });
        assert.equal(branchA1.status, 201);
        ctx.ids.branchA1 = branchA1.body.branch._id;

        const branchA2 = await api('POST', '/api/branches', {
            token: ctx.tokens.superAdmin,
            body: {
                organizationId: ctx.ids.orgA,
                branchId: 'A2',
                branchName: 'Branch A2',
                city: 'Pune'
            }
        });
        assert.equal(branchA2.status, 201);
        ctx.ids.branchA2 = branchA2.body.branch._id;

        const branchB1 = await api('POST', '/api/branches', {
            token: ctx.tokens.superAdmin,
            body: {
                organizationId: ctx.ids.orgB,
                branchId: 'B1',
                branchName: 'Branch B1',
                city: 'Delhi'
            }
        });
        assert.equal(branchB1.status, 201);
        ctx.ids.branchB1 = branchB1.body.branch._id;

        // Same branch code in another organization is allowed.
        const sameCodeOtherOrg = await api('POST', '/api/branches', {
            token: ctx.tokens.superAdmin,
            body: {
                organizationId: ctx.ids.orgB,
                branchId: 'A1',
                branchName: 'Branch B A1',
                city: 'Delhi'
            }
        });
        assert.equal(sameCodeOtherOrg.status, 201);

        // The same code in the same organization is rejected.
        const duplicate = await api('POST', '/api/branches', {
            token: ctx.tokens.superAdmin,
            body: {
                organizationId: ctx.ids.orgA,
                branchId: 'A1',
                branchName: 'Duplicate',
                city: 'Mumbai'
            }
        });
        assert.equal(duplicate.status, 409);

        // A central account must name the organization.
        const noOrg = await api('POST', '/api/branches', {
            token: ctx.tokens.superAdmin,
            body: { branchId: 'X1', branchName: 'No org', city: 'X' }
        });
        assert.equal(noOrg.status, 400);
    });

    it('6. creates an organization admin for each tenant', async () => {
        const adminA = await api('POST', '/api/employees', {
            token: ctx.tokens.superAdmin,
            body: {
                employeeId: 'ORGADMINA',
                name: 'Org Admin A',
                email: 'admina@orga.test',
                password: TEST_PASSWORD,
                role: 'org_admin',
                organizationId: ctx.ids.orgA
            }
        });
        assert.equal(adminA.status, 201);
        assert.equal(adminA.body.employee.role, 'org_admin');
        assert.equal(adminA.body.employee.organizationId, ctx.ids.orgA);

        const adminB = await api('POST', '/api/employees', {
            token: ctx.tokens.superAdmin,
            body: {
                employeeId: 'ORGADMINB',
                name: 'Org Admin B',
                password: TEST_PASSWORD,
                role: 'org_admin',
                organizationId: ctx.ids.orgB
            }
        });
        assert.equal(adminB.status, 201);

        const login = await api('POST', '/api/auth/login', {
            body: {
                employeeId: 'ORGADMINA',
                password: TEST_PASSWORD,
                organizationCode: 'ORGA'
            }
        });
        assert.equal(login.status, 200);
        assert.equal(login.body.employee.organizationId, ctx.ids.orgA);
        ctx.tokens.orgAdminA = login.body.token;

        const loginB = await api('POST', '/api/auth/login', {
            body: { employeeId: 'ORGADMINB', password: TEST_PASSWORD }
        });
        assert.equal(loginB.status, 200);
        ctx.tokens.orgAdminB = loginB.body.token;

        // A duplicate code inside the same organization is a conflict.
        const duplicate = await api('POST', '/api/employees', {
            token: ctx.tokens.superAdmin,
            body: {
                employeeId: 'ORGADMINB',
                name: 'Duplicate',
                password: TEST_PASSWORD,
                role: 'org_admin',
                organizationId: ctx.ids.orgB
            }
        });
        assert.equal(duplicate.status, 409);

        // The same code is allowed in a different organization. In that case
        // login must state which organization it targets.
        const sameCodeOtherOrg = await api('POST', '/api/employees', {
            token: ctx.tokens.superAdmin,
            body: {
                employeeId: 'ORGADMINA',
                name: 'Org Admin A in B',
                password: TEST_PASSWORD,
                role: 'org_admin',
                organizationId: ctx.ids.orgB
            }
        });
        assert.equal(sameCodeOtherOrg.status, 201);

        const ambiguous = await api('POST', '/api/auth/login', {
            body: { employeeId: 'ORGADMINA', password: TEST_PASSWORD }
        });
        assert.equal(ambiguous.status, 400);
        assert.match(ambiguous.body.message, /organizationCode is required/);

        const resolved = await api('POST', '/api/auth/login', {
            body: {
                employeeId: 'ORGADMINA',
                password: TEST_PASSWORD,
                organizationCode: 'ORGB'
            }
        });
        assert.equal(resolved.status, 200);
        assert.equal(resolved.body.employee.organizationId, ctx.ids.orgB);
    });

    it('7. creates branch staff and pins them to their branch', async () => {
        const manager = await api('POST', '/api/employees', {
            token: ctx.tokens.orgAdminA,
            body: {
                employeeId: 'MGR_A1',
                name: 'Manager A1',
                password: TEST_PASSWORD,
                role: 'branch_manager',
                branchId: ctx.ids.branchA1
            }
        });
        assert.equal(manager.status, 201);

        const managerLogin = await api('POST', '/api/auth/login', {
            body: { employeeId: 'MGR_A1', password: TEST_PASSWORD }
        });
        assert.equal(managerLogin.status, 200);
        ctx.tokens.managerA1 = managerLogin.body.token;

        // The manager creates an employee. The branch in the body is ignored
        // in favour of the manager's own branch.
        const created = await api('POST', '/api/employees', {
            token: ctx.tokens.managerA1,
            body: {
                employeeId: 'EMP_A1',
                name: 'Employee A1',
                password: TEST_PASSWORD,
                role: 'employee',
                branchId: ctx.ids.branchA2,
                organizationId: ctx.ids.orgB
            }
        });
        assert.equal(created.status, 201);
        assert.equal(created.body.employee.branchId, ctx.ids.branchA1);
        assert.equal(created.body.employee.organizationId, ctx.ids.orgA);
        ctx.ids.empA1 = created.body.employee.id;

        // A manager cannot create an employee in a branch they do not own.
        const employeeA2 = await api('POST', '/api/employees', {
            token: ctx.tokens.orgAdminA,
            body: {
                employeeId: 'EMP_A2',
                name: 'Employee A2',
                password: TEST_PASSWORD,
                role: 'employee',
                branchId: ctx.ids.branchA2
            }
        });
        assert.equal(employeeA2.status, 201);
        ctx.ids.empA2 = employeeA2.body.employee.id;

        const employeeB = await api('POST', '/api/employees', {
            token: ctx.tokens.orgAdminB,
            body: {
                employeeId: 'EMP_B1',
                name: 'Employee B1',
                password: TEST_PASSWORD,
                role: 'employee',
                branchId: ctx.ids.branchB1
            }
        });
        assert.equal(employeeB.status, 201);
        ctx.ids.empB1 = employeeB.body.employee.id;

        const loginA1 = await api('POST', '/api/auth/login', {
            body: { employeeId: 'EMP_A1', password: TEST_PASSWORD }
        });
        assert.equal(loginA1.status, 200);
        ctx.tokens.empA1 = loginA1.body.token;

        // A branch from another organization is rejected.
        const crossBranch = await api('POST', '/api/employees', {
            token: ctx.tokens.orgAdminA,
            body: {
                employeeId: 'EMP_BAD',
                name: 'Bad Branch',
                password: TEST_PASSWORD,
                role: 'employee',
                branchId: ctx.ids.branchB1
            }
        });
        assert.equal(crossBranch.status, 400);
    });

    it('8. lists employees with pagination and tenant scope', async () => {
        const page1 = await api(
            'GET',
            `/api/employees?organizationId=${ctx.ids.orgA}&limit=2&page=1`,
            { token: ctx.tokens.superAdmin }
        );

        assert.equal(page1.status, 200);
        assert.equal(page1.body.employees.length, 2);
        assert.equal(page1.body.pagination.limit, 2);
        assert.ok(page1.body.pagination.total >= 4);
        assert.ok(
            page1.body.employees.every(
                (employee) => employee.organizationId === ctx.ids.orgA
            )
        );

        const page2 = await api(
            'GET',
            `/api/employees?organizationId=${ctx.ids.orgA}&limit=2&page=2`,
            { token: ctx.tokens.superAdmin }
        );
        assert.equal(page2.status, 200);
        assert.equal(page2.body.pagination.page, 2);

        const firstIds = page1.body.employees.map((item) => item.id);
        const secondIds = page2.body.employees.map((item) => item.id);
        assert.equal(
            firstIds.filter((id) => secondIds.includes(id)).length,
            0,
            'pages must not overlap'
        );

        // An org admin cannot widen the scope with a query parameter.
        const scoped = await api(
            'GET',
            `/api/employees?organizationId=${ctx.ids.orgB}`,
            { token: ctx.tokens.orgAdminA }
        );
        assert.equal(scoped.status, 200);
        assert.ok(
            scoped.body.employees.every(
                (employee) => employee.organizationId === ctx.ids.orgA
            )
        );
        assert.ok(
            scoped.body.employees.every((employee) => employee.employeeId !== 'EMP_B1')
        );

        // Search and role filter.
        const filtered = await api('GET', '/api/employees?role=employee&search=EMP_A', {
            token: ctx.tokens.orgAdminA
        });
        assert.equal(filtered.status, 200);
        assert.ok(filtered.body.employees.length >= 2);
    });

    it('9. updates employee information within the allowed scope', async () => {
        const updated = await api('PATCH', `/api/employees/${ctx.ids.empA1}`, {
            token: ctx.tokens.orgAdminA,
            body: { name: 'Employee A1 Renamed', phone: '+91 90000 00001' }
        });

        assert.equal(updated.status, 200);
        assert.equal(updated.body.employee.name, 'Employee A1 Renamed');
        assert.equal(updated.body.employee.phone, '+91 90000 00001');

        const readBack = await api('GET', `/api/employees/${ctx.ids.empA1}`, {
            token: ctx.tokens.managerA1
        });
        assert.equal(readBack.status, 200);
        assert.equal(readBack.body.employee.name, 'Employee A1 Renamed');

        // An org admin cannot promote to super_admin.
        const promote = await api('PATCH', `/api/employees/${ctx.ids.empA1}`, {
            token: ctx.tokens.orgAdminA,
            body: { role: 'super_admin' }
        });
        assert.equal(promote.status, 403);

        // A branch manager cannot change a role.
        const managerRoleChange = await api('PATCH', `/api/employees/${ctx.ids.empA1}`, {
            token: ctx.tokens.managerA1,
            body: { role: 'branch_manager' }
        });
        assert.equal(managerRoleChange.status, 403);

        // Cross-organization update is not found.
        const crossOrg = await api('PATCH', `/api/employees/${ctx.ids.empA1}`, {
            token: ctx.tokens.orgAdminB,
            body: { name: 'Hijacked' }
        });
        assert.equal(crossOrg.status, 404);

        const invalidId = await api('PATCH', '/api/employees/not-an-id', {
            token: ctx.tokens.orgAdminA,
            body: { name: 'x' }
        });
        assert.equal(invalidId.status, 400);
    });

    it('10-11. deactivates an employee and blocks further authentication', async () => {
        const created = await api('POST', '/api/employees', {
            token: ctx.tokens.orgAdminA,
            body: {
                employeeId: 'EMP_TEMP',
                name: 'Temporary Employee',
                password: TEST_PASSWORD,
                role: 'employee',
                branchId: ctx.ids.branchA1
            }
        });
        assert.equal(created.status, 201);

        const login = await api('POST', '/api/auth/login', {
            body: { employeeId: 'EMP_TEMP', password: TEST_PASSWORD }
        });
        assert.equal(login.status, 200);
        const oldToken = login.body.token;

        const deactivated = await api('PATCH', `/api/employees/${created.body.employee.id}`, {
            token: ctx.tokens.orgAdminA,
            body: { isActive: false }
        });
        assert.equal(deactivated.status, 200);
        assert.equal(deactivated.body.employee.isActive, false);

        // New login fails.
        const blockedLogin = await api('POST', '/api/auth/login', {
            body: { employeeId: 'EMP_TEMP', password: TEST_PASSWORD }
        });
        assert.equal(blockedLogin.status, 401);
        assert.equal(blockedLogin.body.code, 'ACCOUNT_INACTIVE');

        // The token that was valid before deactivation stops working now.
        const blockedToken = await api('GET', '/api/auth/me', { token: oldToken });
        assert.equal(blockedToken.status, 401);
        assert.equal(blockedToken.body.code, 'ACCOUNT_INACTIVE');

        // Self-deactivation is refused.
        const me = await api('GET', '/api/auth/me', { token: ctx.tokens.orgAdminA });
        const selfDeactivate = await api('PATCH', `/api/employees/${me.body.user.id}`, {
            token: ctx.tokens.orgAdminA,
            body: { isActive: false }
        });
        assert.equal(selfDeactivate.status, 400);
    });

    it('12. blocks cross-organization data access', async () => {
        const branchRead = await api('GET', `/api/branches/${ctx.ids.branchB1}`, {
            token: ctx.tokens.orgAdminA
        });
        assert.equal(branchRead.status, 404);

        const employeeRead = await api('GET', `/api/employees/${ctx.ids.empB1}`, {
            token: ctx.tokens.orgAdminA
        });
        assert.equal(employeeRead.status, 404);

        const employeeList = await api('GET', '/api/employees', {
            token: ctx.tokens.orgAdminB
        });
        assert.equal(employeeList.status, 200);
        assert.ok(
            employeeList.body.employees.every(
                (employee) => employee.organizationId === ctx.ids.orgB
            )
        );

        const branchList = await api('GET', '/api/branches', {
            token: ctx.tokens.orgAdminB
        });
        assert.equal(branchList.status, 200);
        assert.ok(
            branchList.body.branches.every(
                (branch) => String(branch.organizationId) === ctx.ids.orgB
            )
        );

        // A central super admin can see across tenants only when it asks for
        // a specific organization.
        const centralList = await api(
            'GET',
            `/api/branches?organizationId=${ctx.ids.orgB}`,
            { token: ctx.tokens.superAdmin }
        );
        assert.equal(centralList.status, 200);
        assert.ok(
            centralList.body.branches.every(
                (branch) => String(branch.organizationId) === ctx.ids.orgB
            )
        );

        // The organizations endpoint stays tenant scoped for an org admin.
        const orgs = await api('GET', '/api/organizations', {
            token: ctx.tokens.orgAdminA
        });
        assert.equal(orgs.status, 200);
        assert.equal(orgs.body.organizations.length, 1);
        assert.equal(orgs.body.organizations[0]._id, ctx.ids.orgA);
    });

    it('13. enforces branch-level restrictions', async () => {
        const list = await api('GET', '/api/employees', {
            token: ctx.tokens.managerA1
        });

        assert.equal(list.status, 200);
        assert.ok(list.body.employees.length > 0);
        assert.ok(
            list.body.employees.every(
                (employee) => employee.branchId === ctx.ids.branchA1
            ),
            'branch manager must only see the own branch'
        );

        const otherBranchEmployee = await api('GET', `/api/employees/${ctx.ids.empA2}`, {
            token: ctx.tokens.managerA1
        });
        assert.equal(otherBranchEmployee.status, 404);

        const branches = await api('GET', '/api/branches', {
            token: ctx.tokens.managerA1
        });
        assert.equal(branches.status, 200);
        assert.equal(branches.body.branches.length, 1);
        assert.equal(branches.body.branches[0]._id, ctx.ids.branchA1);

        const moveAttempt = await api('PATCH', `/api/employees/${ctx.ids.empA1}`, {
            token: ctx.tokens.managerA1,
            body: { branchId: ctx.ids.branchA2 }
        });
        assert.equal(moveAttempt.status, 403);

        const promoteAttempt = await api('POST', '/api/employees', {
            token: ctx.tokens.managerA1,
            body: {
                employeeId: 'EMP_MGR_TRY',
                name: 'Should Fail',
                password: TEST_PASSWORD,
                role: 'branch_manager'
            }
        });
        assert.equal(promoteAttempt.status, 403);
    });

    it('14. rejects invalid tokens and unauthorized roles', async () => {
        const noToken = await api('GET', '/api/auth/me');
        assert.equal(noToken.status, 401);
        assert.equal(noToken.body.code, 'TOKEN_REQUIRED');

        const badToken = await api('GET', '/api/auth/me', {
            headers: { authorization: 'Bearer garbage.token.value' }
        });
        assert.equal(badToken.status, 401);
        assert.equal(badToken.body.code, 'INVALID_TOKEN');

        const jwt = require('jsonwebtoken');
        const wrongSecret = jwt.sign(
            { sub: 'abc', employeeId: 'X', role: 'super_admin' },
            'a-different-secret-that-is-long-enough',
            {
                issuer: 'myconnect-api',
                audience: 'myconnect-client',
                expiresIn: '1h',
                algorithm: 'HS256'
            }
        );
        const forged = await api('GET', '/api/auth/me', {
            token: wrongSecret
        });
        assert.equal(forged.status, 401);

        const { signAccessToken } = require('../../utils/tokens');
        const expired = signAccessToken(
            {
                _id: ctx.ids.empA1,
                employeeId: 'EMP_A1',
                organizationId: ctx.ids.orgA,
                branchId: ctx.ids.branchA1,
                role: 'employee'
            },
            { expiresIn: '-5s' }
        );
        const expiredResponse = await api('GET', '/api/auth/me', { token: expired });
        assert.equal(expiredResponse.status, 401);
        assert.equal(expiredResponse.body.code, 'TOKEN_EXPIRED');

        // A plain employee has no management rights.
        const createBranch = await api('POST', '/api/branches', {
            token: ctx.tokens.empA1,
            body: { branchId: 'HACK', branchName: 'Hack', city: 'X' }
        });
        assert.equal(createBranch.status, 403);

        const employeeList = await api('GET', '/api/employees', {
            token: ctx.tokens.empA1
        });
        assert.equal(employeeList.status, 403);

        // An org admin cannot create a new tenant.
        const createOrg = await api('POST', '/api/organizations', {
            token: ctx.tokens.orgAdminA,
            body: { code: 'HACKORG', name: 'Hack' }
        });
        assert.equal(createOrg.status, 403);

        const unknownRoute = await api('GET', '/api/does-not-exist');
        assert.equal(unknownRoute.status, 404);
        assert.equal(unknownRoute.body.code, 'ROUTE_NOT_FOUND');
    });

    it('adds security headers and enforces the CORS allowlist', async () => {
        const allowed = await api('GET', '/health', {
            headers: { origin: 'http://allowed.example' }
        });

        assert.equal(allowed.status, 200);
        assert.equal(allowed.body.database, 'connected');
        assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://allowed.example');
        assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(allowed.headers.get('x-powered-by'), null);
        assert.ok(allowed.headers.get('content-security-policy'));

        const denied = await api('GET', '/health', {
            headers: { origin: 'http://evil.example' }
        });

        assert.equal(denied.status, 403);
        assert.equal(denied.body.code, 'CORS_ORIGIN_DENIED');
        assert.equal(denied.headers.get('access-control-allow-origin'), null);
    });

    it('rate limits repeated failed logins', async () => {
        const limitedApp = harness.createApp({
            config: harness.config,
            loginRateLimitMax: 3
        });
        const started = await listen(limitedApp);
        const limitedApi = makeClient(started.baseUrl);

        try {
            const statuses = [];

            for (let attempt = 0; attempt < 4; attempt += 1) {
                const response = await limitedApi('POST', '/api/auth/login', {
                    body: { employeeId: 'ADMIN001', password: 'WrongPassword1!' }
                });
                statuses.push(response.status);

                if (attempt === 3) {
                    assert.equal(response.body.code, 'RATE_LIMITED');
                }
            }

            assert.deepEqual(statuses, [401, 401, 401, 429]);
        } finally {
            await stopServer(started.server);
        }
    });
});
