# MY CONNECT — Backend Roadmap

Each milestone is small enough to review in one change and leaves the API in a
working state. Milestone 1 is done; the rest is planned.

## Milestone 1 — Foundation and multi-tenancy (DONE in this change)

- Organization model and tenant boundary on `Branch` and `Employee`.
- JWT with `organizationId`, `branchId`, `role`; the middleware reloads the
  employee so deactivation and role changes take effect at once.
- Central error contract, input validators, async wrapper, structured logger,
  graceful shutdown, `app.js` split from `server.js`, bootstrap script.
- Branch and employee APIs scoped by organization and branch.
- Unit tests for tenant scoping, tokens, auth middleware, employee scope rules
  and validators (`npm test`).

Follow-ups required:

- **Data migration**: existing `Employee` and `Branch` documents have no
  `organizationId`. Run `node scripts/migrateTenant.js --dryRun` first, then
  without the flag. It creates the organization and branch, attaches the rows
  and rebuilds the indexes. Until then, those rows are invisible.
- Rate limiting on `/api/auth/login` and security headers.
- CORS allowlist through an env variable.

## Milestone 2 — Organization lifecycle and onboarding

- Update organization (name, status, settings), suspend/activate.
- Organization settings: timezone, working hours, call-disposition list.
- Super-admin dashboard aggregates (counts per organization).
- Audit log collection for every write on tenant data.
- Integration tests with a real Mongo (Docker or `mongodb-memory-server`).

## Milestone 3 — Authentication hardening and RBAC depth

- Refresh tokens with rotation and revocation, logout.
- Password change, reset by admin, forced first-login change.
- Permission matrix instead of role string checks (`permissions` collection or
  a constant map) so branch managers can get granular rights.
- Login throttling and lockout, login history.
- Optional TOTP for super admin.

## Milestone 4 — CRM: customers, leads, follow-ups

- `Customer` (organization scoped, optional branch, owner employee).
- `Lead` with status pipeline, source, assignment to one employee.
- Assignment rules and reassignment history.
- `FollowUp` with due time, channel, status; indexes for "due soon".
- Endpoints: CRUD, list with filters and pagination, assign, bulk import (CSV).
- Duplicate detection per organization (phone/email).

## Milestone 5 — Telephony integration

- `TelephonyConfig` per organization: provider, credentials (encrypted at
  rest), the one incoming and one outgoing virtual number.
- Provider adapter interface so a specific provider stays swappable.
- Outgoing call initiation endpoint; provider call reference stored.
- Webhook endpoint with signature verification, raw-body capture, replay
  protection and a deduplicated raw event store.

## Milestone 6 — Call lifecycle and recordings

- `Call` model: direction, from/to, employee, customer, branch, timestamps,
  status, provider IDs, recording reference.
- Translate provider events into ordered transitions; reject invalid
  transitions; handle out-of-order events with a sequence/version check.
- Recording metadata and a signed, short-lived access URL endpoint guarded by
  role plus call participation.
- Call history endpoints with branch and employee filters.

## Milestone 7 — Asynchronous processing (RabbitMQ)

- Publish webhook events to a durable queue after the signature check; the
  HTTP handler returns fast.
- Consumers: call writer, assignment updater, analytics counters.
- Retry with backoff, dead-letter queue, idempotency key per provider event.
- Start only when volume justifies it; a single worker process is enough.

## Milestone 8 — Real-time (Socket.IO)

- Authenticate the socket with the same JWT, join rooms per organization and
  branch.
- Emit call and assignment events from the consumer.
- Redis adapter only when more than one Node instance runs.

## Milestone 9 — Notifications

- Follow-up due reminders (a scheduled job; Celery only if Python is already
  in use, otherwise `node-cron`).
- In-app notification model, read state, per-user preferences.

## Milestone 10 — Analytics and reporting

- Pre-aggregated daily rollups per branch and employee: calls, answered,
  missed, talk time, follow-ups due/completed, conversion.
- Endpoints for the super-admin dashboard and branch dashboards.
- Keep aggregation in MongoDB pipelines first; move to a separate store only
  after measured need.

## Milestone 11 — Testing, security, deployment

- Integration tests per module against a disposable Mongo.
- Security review: dependency audit, helmet, rate limits, secret rotation,
  encrypted telephony credentials, least-privilege DB user.
- Dockerfile and `docker-compose` for local dev (app, Mongo, Redis).
- GitHub Actions: lint, test, build image.
- Health and readiness endpoints, structured logs with request IDs.

## Deliberately deferred

- Python/FastAPI/Celery: no current workload needs it. Use it only for
  speech-to-text or heavy analytics, behind the same organization boundary.
- Microservices: not justified at this scale.
- Paid services: none are required for the next milestones. A managed MongoDB
  free tier is enough for development.
