# Milestone 1.1 — Database Integration and Verification Report

Date: 2026-12-09
Scope: verification of the Milestone 1 multi-tenant backend. No CRM code was
added and no module was restructured.

## 1. Database connection status

| Target | Result | Evidence |
| --- | --- | --- |
| Configured Atlas cluster `mongodb+srv://mukilan17.lfztobs.mongodb.net/my_connect` (credentials in `.env`) | **FAILED** | Driver message: "Could not connect to any servers in your MongoDB Atlas cluster… IP that isn't whitelisted." The server exits with code 1. |
| Real local `mongod` 8.3.16 (started by `mongodb-memory-server`) | **OK** | 19 integration tests ran against it; migration script ran against it three times. |
| Mocked database | Not used | Every integration test sends HTTP requests and reads real MongoDB documents. |

The configured Atlas cluster cannot be reached from this machine until this
machine's IP is added to Atlas Network Access. This is an environment step, not
a code defect.

Startup behaviour was checked with the real `.env`:

```
{"level":"info","message":"Connecting to MongoDB at mongodb+srv://mukilan17.lfztobs.mongodb.net/my_connect"}
{"level":"error","message":"MongoDB connection failed for mongodb+srv://...",
 "meta":{"hint":"Check that this machine IP is allowed in MongoDB Atlas Network Access, and that the cluster is running."}}
process exit code: 1
```

The API does not start without a database. There is no fallback and no silent
continue.

### Configuration changes

- `config/env.js` validates `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGINS`, port,
  JWT lifetime, issuer, audience, rate limits and proxy trust.
- Production requires a JWT secret of at least 32 characters and a non-empty
  `CORS_ORIGINS` list. Wildcard CORS is rejected.
- Connection errors add an actionable hint for whitelist, authentication,
  DNS, refused and timeout failures.
- `npm run db:check` prints the target (credentials hidden), the server
  version and document counts.
- `GET /health` reports the live database state and returns 503 when the
  database is not connected.

### Environment file check

`.env` contains `MONGODB_URI` and `JWT_SECRET`. It does not contain
`NODE_ENV`, `CORS_ORIGINS`, `JWT_EXPIRES_IN`, `JWT_ISSUER` or the rate-limit
settings; the defaults in `config/env.js` cover development. `.env.example`
lists every supported variable. `.env` also contains one stray shell line
without a key (`node -e "console.log(...)"`). Dotenv ignores it, but it should
be deleted. It was left untouched because it is a secret-bearing file.

## 2. Git baseline

- `git init` created the repository in the project root.
- `.gitignore` now excludes `.env`, `.env.*` (except `.env.example`), keys and
  certificates, `backups/`, dumps (`.dump`, `.bson`, `.archive`), logs and
  `node_modules/`.
- `git check-ignore` confirmed that `.env`, `node_modules/` and `backups/` are
  ignored.
- A baseline commit contains the audited Milestone 1 code plus this milestone.

## 3. Migration safety review (`scripts/migrateTenant.js`)

Findings and changes:

1. **Index handling was too broad.** `syncIndexes()` drops every index that is
   not declared by the schema. Replaced with `createIndexes()`, which only
   builds declared indexes. The two known legacy indexes (`employeeId_1`,
   `branchId_1`) are dropped explicitly, after checking that they exist.
2. **No backup existed.** A JSON backup of all three collections is written to
   `backups/` before any write. `--skipBackup` exists but is discouraged.
3. **No post-check.** The script now verifies that no branch or employee is
   left unscoped and fails if any remain.
4. **Dry-run output was ambiguous.** It now prints counts, the planned index
   changes and the exact documents to change, and always ends with
   `[dryRun] No changes written.`
5. **Overwrite safety confirmed.** Only missing fields are set
   (`organizationId: { $in: [null, undefined] }`). Names, passwords, roles and
   timestamps are not touched. Super admin accounts stay central.
6. **Determinism confirmed.** The organization is chosen by
   `--organizationCode` (default `MYCONNECT`) and the branch by
   `--branchCode` (default `HQ`). Re-running finds both by code and changes
   nothing.

### Dry-run results

Against the disposable real database seeded with one legacy branch and two
legacy employees (the exact run from the integration test):

```
Mode: DRY RUN (no writes)
Connected to database "myconnect_e2e"
[dryRun] Would create organization MIGTEST

Preflight:
  branches without organization : 1
  employees without organization: 1
    of which without branch     : 1
  super_admin accounts (kept central): 1

[dryRun] No changes written.
```

After that run, the test confirmed: 0 organizations, 0 scoped branches, 0
scoped employees, and 0 backup files. Nothing was written.

Against the configured Atlas database: **not executed**, because the
connection failed before any read (IP allowlist). No migration has been run
against real data.

### Write-run verification (disposable test database only)

- Organization `MIGTEST` created once; branch `HQ` created once.
- Legacy branch and employee received the organization id.
- Legacy employee received branch `HQ`; name, password hash and role unchanged.
- Super admin kept no organization and no branch.
- Backup file contained all three collections before the change.
- Second run: "Branches updated: 0", "Employees updated: 0", no new documents.
- Old indexes removed, compound tenant indexes present, and the same employee
  code inserted successfully in a second organization.

## 4. Integration test results

`npm run test:integration` runs a real `mongod`, a real Express server and real
HTTP requests. Result: **19 tests, 19 passed, 0 failed.**

| # | Flow | Result |
| --- | --- | --- |
| 1 | Bootstrap first super admin with `scripts/bootstrap.js`, and run it twice | Pass — one document, second run reports "already exists" |
| 2 | Super admin login; wrong password, unknown ID, empty body | Pass — 200, 401, 401, 400 |
| 3 | Authenticated profile (`/api/auth/me`, `/api/employee/profile`) | Pass |
| 4 | Create two organizations; duplicate code; missing name | Pass — 201, 201, 409, 400 |
| 5 | Create branches; same code in another organization; duplicate in same organization; missing organization for super admin | Pass — 201, 201, 409, 400 |
| 6 | Create organization admin per tenant; duplicate in same organization; same code in another organization; ambiguous login | Pass — 201, 409, 201, 400 with `organizationCode` requirement, then 200 |
| 7 | Create branch employee (manager, org admin), cross-organization branch rejected | Pass — employee forced to the manager's branch |
| 8 | List employees with pagination, search, role filter, tenant scope | Pass — pages do not overlap, totals correct, org filter cannot be widened |
| 9 | Update employee; role escalation blocked; cross-organization update; invalid id | Pass — 200, 403, 403, 404, 400 |
| 10 | Deactivate employee | Pass — `isActive=false` persisted |
| 11 | Deactivated employee cannot authenticate (new login and old token) | Pass — 401 `ACCOUNT_INACTIVE` for both |
| 12 | Cross-organization data access (branches, employees, lists, organizations) | Pass — 404 for other tenant records, 1 organization returned for an org admin |
| 13 | Branch-level restrictions (list, read, branches, move, role) | Pass — only own branch visible, 404/403 elsewhere |
| 14 | Invalid tokens (missing, garbage, forged secret, expired) and unauthorized roles | Pass — 401/403 with stable codes |
| — | Helmet headers, CORS allowlist, `/health` database state | Pass — `nosniff`, CSP present, no `x-powered-by`; allowed origin echoed, other origin 403 `CORS_ORIGIN_DENIED` |
| — | Login rate limiting | Pass — statuses `[401, 401, 401, 429]` with a limit of 3 |

### Real bugs found by these tests and fixed

1. **Organization admin could not read its own organization.**
   `GET /api/organizations` and `GET /api/auth/me/organization` filtered by
   `organizationId`, but organization documents are the tenant root and have no
   such field. Both now query by the verified id from the token.
2. **Inactive login returned the wrong error code.** `/api/auth/login` threw
   `ACCOUNT_INACTIVE` as a message but the generic `AUTHENTICATION_ERROR` code.
   The specific code is now set, so the frontend can react correctly.
3. **Migration dry-run had two different final messages.** Now consistent.

## 5. Security improvements

- **Helmet** on every response. Verified headers: `x-content-type-options`,
  `content-security-policy`, no `x-powered-by`.
- **Explicit CORS allowlist** from `CORS_ORIGINS` (default: three localhost
  origins in development). Unknown origins get 403 `CORS_ORIGIN_DENIED`.
  Wildcard is rejected at startup.
- **Login rate limit**: 10 failed attempts per 15 minutes per IP by default,
  configurable. Successful logins do not count. Response is 429
  `RATE_LIMITED`.
- **JWT configuration**: algorithm pinned to `HS256`, issuer and audience
  checked on verify, lifetime from `JWT_EXPIRES_IN`, secret required, minimum
  32 characters in production.
- **Consistent authentication errors**: every auth failure leaves through the
  central error handler with a stable code:
  `TOKEN_REQUIRED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_STALE`,
  `ACCOUNT_INACTIVE`, `FORBIDDEN`, `RATE_LIMITED`.
- **Fail-fast startup** and no API without a database.
- **No new secrets in code.** Dependency additions: `helmet`,
  `express-rate-limit` (runtime), `mongodb-memory-server` (development only).

## 6. Remaining bugs and limitations

1. **Atlas is unreachable** from this machine (IP allowlist). Real-data
   behaviour is unverified until that changes.
2. **Rate-limit store is in memory.** Counters reset on restart and are not
   shared between instances. This is acceptable for one process; a shared
   store is needed before running several instances.
3. **The limiter covers all `/api/auth/*` routes**, not only login. Harmless
   now; narrow it if more auth routes are added.
4. **No refresh token or logout revocation.** A stolen token works until it
   expires (default 1 day). Deactivation does take effect immediately.
5. **Duplicate employee codes across organizations require
   `organizationCode` at login.** The test proves the 400 response. The
   frontend must send that field when it is needed.
6. **`lastLoginAt` update swallows errors.** Deliberate: a failed timestamp
   must not block login.
7. **Legacy super admins keep no `organizationId` field** (missing, not null).
   Both are treated as central. Not harmful; normalise later if desired.
8. **Backup restore is manual.** The script writes JSON; it does not restore.
9. **HSTS only matters behind TLS.** The API should run behind a reverse proxy
   with HTTPS in production.
10. **No audit log** for writes yet.

## 7. Manual steps still required

1. In MongoDB Atlas, add this machine's IP (or `0.0.0.0/0` for a short test
   window) under **Network Access**. Then run:
   `npm run db:check`
2. Alternatively, run a local MongoDB on `127.0.0.1:27017` and set
   `MONGODB_URI=mongodb://127.0.0.1:27017/myconnect`.
3. Review the dry run against the real database:
   `node scripts/migrateTenant.js --dryRun`
4. Take a database backup (Atlas snapshot or `mongodump`), then run the
   migration without `--dryRun`. The script also writes a JSON backup to
   `backups/`.
5. Create the first admin:
   `npm run bootstrap -- --employeeId ADMIN001 --password "<strong password>"`
6. Delete the stray non-key line in `.env`.
7. For production: set `NODE_ENV=production`, `CORS_ORIGINS`,
   `JWT_SECRET` (32+ characters) and `LOGIN_RATE_LIMIT_MAX`.

## 8. Test commands

```
npm run test:unit          # 40 tests, no database needed
npm run test:integration   # 19 tests, real mongod + real HTTP
npm test                   # both suites, 59 tests, all passed
```

## 9. Next milestone

**Milestone 2 — CRM: customers, leads and follow-ups.** The tenant boundary,
RBAC and verification harness are now in place. CRM is the next vertical slice:
organization-scoped `Customer` and `Lead` models, lead assignment to one
employee, follow-up scheduling, paginated and filterable endpoints, and
integration tests that reuse `tests/integration/helpers/harness.js`.
