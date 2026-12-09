# MY CONNECT — Backend Audit

Date: 2026-12-09
Scope: the repository at `C:\MINE\open_backend\open_backend`.

## 1. Existing architecture

The repository is a single Express server with Mongoose models. There is no
build step, no TypeScript, no test suite and no Git history at audit time
(`git status` reported "not a git repository").

| Item | Reality |
| --- | --- |
| Language | JavaScript, CommonJS (`require`) |
| Framework | Express 4.22 (not Express 5) |
| Database | MongoDB through Mongoose 9 |
| Auth | Single `POST /api/auth/login`, JWT with `employeeId` and `role` only |
| Layer split | Route files talk to models directly; no service or repository layer |
| Middleware | `authMiddleware`, `allowRoles` |
| Validation | Manual presence checks in one route only |
| Error handling | Per-route `try/catch`, inconsistent bodies |
| Logging | `console.log` / `console.error` |
| Tests | None (`npm test` exited 1) |
| Docs | None |

This is a modular monolith in name only: there is one app entry point, but no
domain separation, no organization concept and no shared error or validation
contract.

## 2. Existing folder structure (before this milestone)

```
.
├── server.js              Express bootstrap + Mongo connect
├── createTestEmployee.js  Dev seed for a single super admin
├── package.json
├── .env                   MONGODB_URI, JWT_SECRET (values not inspected)
├── models/
│   ├── Branch.js          branchId, branchName, city, state, isActive
│   └── Employee.js        employeeId, name, email, passwordHash, role, isActive
├── middleware/
│   ├── authMiddleware.js  Verifies JWT, sets req.user from token
│   └── roleMiddleware.js  allowRoles(...roles)
└── routes/
    ├── authRoutes.js      POST /api/auth/login
    ├── branchRoutes.js    POST /, GET / (super_admin only)
    └── employeeRoutes.js  GET /api/employee/profile (echoes token)
```

## 3. Implemented features

| Feature | Code exists | Tested | Production-ready |
| --- | --- | --- | --- |
| Employee login with bcrypt password check | Yes | Before: no. Now: unit tests | Before: no. Now: closer (see §6) |
| JWT issue and verification | Yes | Now: yes | Before: no (`isActive` not re-checked) |
| Role gate (`allowRoles`) | Yes | Now: indirectly | Before: role trusted from token |
| Branch create and list | Yes | No HTTP test | Before: no — no tenant scope |
| Employee profile endpoint | Stub | No | No — returned token contents only |

"Implemented" means the code runs and does what its name says. Nothing was
tested at audit time.

## 4. Partially implemented features

- **Branch management**: create and list only. No update, no deactivate, no
  organization link, no branch manager scoping.
- **Employee management**: only a profile stub. No create, list, update,
  deactivate or role change endpoint.
- **Authentication**: login only. No `/me`, no refresh, no logout, no rate
  limiting, no password policy, no account lockout.

## 5. Missing features

Organization/tenant model, employee CRUD, RBAC beyond two roles, customer and
lead management, follow-ups, telephony provider configuration, webhook
processing, call lifecycle, recordings and access control, Socket.IO,
RabbitMQ workers, notifications, analytics, dashboards, Docker, CI, test
coverage.

## 6. Critical bugs and security issues found

1. **No organization concept — total multi-tenant isolation failure.** Any
   `super_admin` could read every branch. Employee IDs were globally unique, so
   tenants collided. This was the highest risk in the codebase.
2. **Role and active state trusted from the token.** A deactivated employee
   kept full access for up to 24 hours. A demotion did the same.
3. **Branch route trusted arbitrary input.** `POST /api/branches` stored any
   string `branchId`; duplicate handling relied on the raw `11000` code.
4. **No validation** on branch create: missing `branchName` or `city` produced a
   Mongo validation error, which became a generic 500 with no details.
5. **Inconsistent errors**: some routes returned `{message}`, the 404 did not
   exist, and thrown errors outside a `try/catch` could leak a stack.
6. **`server.js` bound to all interfaces** and had no graceful shutdown.
7. **Hardcoded test credentials** printed by `createTestEmployee.js`; no
   `.gitignore`, so `.env` could be committed.
8. **No HTTP security headers, no rate limiting.** Login is brute-forceable.
9. **CORS wide open** (`cors()` with no origin allowlist).

Fixed in this milestone: 1, 2, 3, 4, 5, 6, 7 (partially), 9 (deferred, see
roadmap). Still open: rate limiting, security headers, refresh tokens.

## 7. Database schema assessment

Before: `Employee.employeeId` unique globally; `Branch.branchId` unique
globally. No `organizationId` anywhere, so a tenant boundary was impossible.
No compound indexes, no branch link for employees, no role enum (any string
was accepted).

After this milestone:

- `Organization` — `code` (unique), `name`, `status`, `isActive`, `settings`.
- `Branch` — `organizationId` (required, indexed) + compound unique
  `{organizationId, branchId}`.
- `Employee` — `organizationId`, `branchId`, enum role, compound unique
  `{organizationId, employeeId}`, `lastLoginAt`; schema-level rule: only
  `super_admin` may omit `organizationId`, and branch roles require `branchId`.

Migration: `scripts/migrateTenant.js` attaches old rows to an organization and
branch, and drops the old global unique indexes. It has not been run against a
real database yet (no MongoDB instance was reachable during this work), so old
rows are still invisible to the scoped endpoints until it runs.

Still missing: unique email per organization, soft-delete policy, audit log.

## 8. API inventory

| Method | Path | Roles | Status |
| --- | --- | --- | --- |
| GET | `/` | public | Was present, now no fake "Connected" field |
| GET | `/health` | public | New |
| POST | `/api/auth/login` | public | Rewritten: org-aware, active check, dummy hash |
| GET | `/api/auth/me` | any auth | New |
| GET | `/api/auth/me/organization` | org user | New |
| POST | `/api/organizations` | super_admin | New |
| GET | `/api/organizations` | super_admin, org_admin | New, scoped |
| POST | `/api/branches` | super_admin, org_admin | Rewritten, validated, tenant scoped |
| GET | `/api/branches` | all roles | Rewritten, scoped by org and branch |
| GET | `/api/branches/:id` | super_admin, org_admin, branch_manager | New, scoped |
| POST | `/api/employees` | super_admin, org_admin, branch_manager | New, tenant guard |
| GET | `/api/employees` | super_admin, org_admin, branch_manager | New, scoped + paginated |
| GET | `/api/employees/:id` | any auth (branches scoped) | New |
| PATCH | `/api/employees/:id` | super_admin, org_admin, branch_manager | New, scoped |
| GET | `/api/employee/profile` | any auth | Kept for backward compatibility |

`/api/employee` and `/api/employees` both mount the employee router.

## 9. Technical debt

- No service layer; routes still hold business rules (acceptable for now, but
  this must change with CRM and telephony).
- No input schema library; validators are hand-written. Good enough until the
  payloads grow.
- No migrations (planned: `migrate-mongo` or a small script).
- No request ID / correlation logging; logger is a console wrapper.
- No rate limiting or security headers (no new dependency added in this
  milestone to keep the change reviewable).
- Tests are unit-level only. No integration test against a real Mongo yet, so
  HTTP flows were not executed end to end.
- `package.json` still has no lockfile review/CI.

## 10. Recommended development sequence

See `docs/BACKEND_ROADMAP.md`. Milestone 1 (foundation + multi-tenancy +
RBAC) is implemented in this change; CRM is next.
