# MY CONNECT Development Progress

Last updated: 2026-12-10

## Completed

### CRM and multi-tenant foundation
- Customers, leads, and follow-ups with tenant, branch, and employee scoping derived from verified authentication.
- Organization, branch, and employee administration surfaces.
- Encrypted telephony configuration and webhook processing.

### Phase 2 — Real-time communication
- Socket.IO integrated with the existing Express server and JWT authentication.
- Organization, branch, and employee rooms derived from server-verified identity; clients cannot join another tenant's rooms or impersonate an employee.
- Presence, availability changes, heartbeat/stale cleanup, reconnection support, and graceful shutdown.
- Periodic revalidation disconnects sockets for inactive, deleted, or organization-mismatched employees and emits `session:revoked`.
- Telephony, CRM, workforce, dashboard, and notification events are emitted only after successful persistence.
- Exactly-once follow-up reminders use an atomic `reminderSentAt` claim.
- Dashboard metric updates are published after successful reads without allowing a metrics failure to roll back the completed change.
- React obtains live updates through a centralized realtime client; lists refresh from the API, notifications are displayed in the header, and connection state is visible.
- Integration coverage includes authentication, tenant/branch isolation, employee-addressed events, reconnection, inactive-account revocation, webhook propagation, and reminder delivery.

### Phase 3 — Call recordings: service layer
- Recording metadata is stored on `CallLog` (`providerUrl`, `storageKey`, `durationSeconds`, `contentType`, `bytes`). API responses expose only availability and metadata — never the provider URL or object key.
- An S3-compatible object-storage adapter in `backend/services/recordingStorage.js` uses SigV4 signing with Node built-ins only (no new dependency). It supports signed PUT/GET, presigned GET URLs capped at 900 seconds, and a public-read prefix fallback.
- Object keys are server-derived (`recordings/<organizationId>/<callLogId>.audio`), never from client or provider strings.
- Controls in `backend/utils/recording.js` copy bytes into configured storage, resolve playback only from our own stored objects, and audit every authorized download (`action: download`). A provider URL alone is intentionally not playable or redirectable; bytes must first be copied into our storage.
- Routes: `GET /api/call-logs/:id/recording/meta` and tenant/branch/employee-scoped `GET /api/call-logs/:id/recording`.
- Frontend: the Call Logs page has a Recording column with a lazily fetched, authenticated blob player; the JWT is attached only to same-origin API requests and object URLs are revoked on unmount.
- Integration coverage verifies metadata does not leak locators, stored bytes are served with the expected content type, downloads are audited, provider-only recordings return 404, and another organization's employee receives 404.
- Storage is configured through `RECORDING_STORAGE_*` environment variables (see `backend/.env.example`). No cloud credentials are present in this environment, so no live cloud-storage integration is claimed; the independent service layer is implemented and tested against a real local HTTP object prefix.

### Phase 4 — Reporting and analytics (service and UI complete)
- `backend/services/reporting.js` computes organization reports from real MongoDB counts and aggregations (`Lead`, `Customer`, `CallLog`, `FollowUp`), grouped by lead status/priority, call status, and UTC day, plus per-employee performance with names joined from `Employee`.
- `backend/routes/reportingRoutes.js` exposes `GET /api/reports/overview?organizationId&from&to&branchId` behind JWT auth and role gating. Scope is derived from the verified `req.user`: organization admins are pinned to their own organization, branch managers to their branch, and employees to their own assigned leads/calls/follow-ups. A central super admin must name an organization. Ranges default to 30 days and are capped at 366 days.
- Frontend: a Reports page with range presets (7/30/90 days), metric tiles, status bar lists, a per-day call table, and an employee performance table; refetches on realtime metric updates. The reporting route and nav entry are wired for every signed-in role.
- Integration coverage in `backend/tests/integration/reporting.test.js` verifies tenant-scoped totals and breakdowns, employee-level self-scoping (no colleague or cross-tenant leakage), the synthetic self-row behavior, and the super-admin organization requirement.

### Background jobs
- Follow-up reminders run on a 60-second sweep and claim each reminder exactly once.
- Vehicle for other recurring work exists (`backend/services/followUpReminders.js` pattern); job scheduling, retry observability, and stuck-job recovery are not yet generalized.

## Verification baseline
- Backend: **83 tests passing, 7 suites, 0 failures** (`cd backend && npm test`).
- Frontend: production build succeeds (`cd frontend && npm run build`).
- Static serving smoke check: `cd backend && npm run smoke:static`.

### Phase 5 — Production readiness foundations
- CI: `.github/workflows/ci.yml` runs the full backend test suite and the frontend production build on pushes and pull requests.
- Container: a multi-stage `Dockerfile` builds the frontend, installs production dependencies only, runs as the `node` user, and takes all configuration from the environment. `.dockerignore` excludes local artifacts and `.env` files.
- Single-process serving: when `frontend/dist` exists, Express serves the built SPA (including at `/`) with an index fallback; unknown API and socket paths still return the JSON 404 handler. Verified by `npm run smoke:static` and by the full test suite with the build present.

### Phase 6 — Mobile experience, job hardening, operations visibility
- Mobile: the sidebar is replaced by a Menu toggle on small screens instead of disappearing, the top bar keeps realtime/notifications reachable, tables/panels/modals/notifications adapt within the viewport, and the workspace picker is styled consistently.
- Background jobs: the follow-up reminder sweep cannot overlap itself, tracks last-sweep outcome and consecutive failures, and re-claims due reminders on the next successful sweep after a failure.
- Operations: `GET /api/operations/status` (admin-only) reports database state, uptime, memory, realtime connection count, reminder job status, and recording-storage configuration booleans without exposing secrets. The public `/health` payload adds memory only.
- Runbook: `docs/OPERATIONS.md` covers container deployment, first-admin bootstrap, monitoring endpoints and alerts, Atlas backup/restore drills, recording-object retention, job failure handling, and credential rotation.

## Current phase
- PHASE 7 — Credential-dependent go-live: real telephony calling, provider recording ingestion, and live storage verification.

## Remaining work
- Verify real provider webhooks and recording ingestion against a live telephony account (the code path is implemented and tested; the provider itself is not connected).
- Verify a live S3-compatible bucket with provisioned storage credentials.
- Verify the launch checklist (see §5 in this doc) before production launch.

## External blockers
- **Telephony provider credentials are not configured in this environment.** Real incoming/outgoing calling and provider recording callbacks cannot be verified until an account, credentials, and the two central numbers per organization are supplied. No calling is faked.
- **Object-storage credentials are not configured in this environment.** The storage adapter and delivery controls are implemented and locally tested, but a live S3-compatible bucket cannot be verified until `RECORDING_STORAGE_BUCKET`, `RECORDING_STORAGE_ENDPOINT`, `RECORDING_STORAGE_ACCESS_KEY_ID`, and `RECORDING_STORAGE_SECRET_ACCESS_KEY` are supplied. If a public-read prefix is used instead, supply `RECORDING_STORAGE_PUBLIC_BASE_URL`.

## Architectural decisions
- Modular monolith; JavaScript/Express/Mongoose backend; React/TypeScript frontend.
- Provider adapter interface behind per-organization `TelephonyConfig`.
- Two centrally managed numbers per organization: incoming + outgoing.
- Credential encryption at rest; idempotent webhook processing.
- Socket rooms derive from server-verified identity, never client-supplied IDs.
- Socket.IO is transient delivery only; durable business state remains in MongoDB.
- Recording locators are private server-side metadata; clients receive metadata or authenticated bytes only.
