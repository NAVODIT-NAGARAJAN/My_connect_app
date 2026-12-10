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
- An S3-compatible object-storage adapter in `services/recordingStorage.js` uses SigV4 signing with Node built-ins only (no new dependency). It supports signed PUT/GET, presigned GET URLs capped at 900 seconds, and a public-read prefix fallback.
- Object keys are server-derived (`recordings/<organizationId>/<callLogId>.audio`), never from client or provider strings.
- Controls in `utils/recording.js` copy bytes into configured storage, resolve playback only from our own stored objects, and audit every authorized download (`action: download`). A provider URL alone is intentionally not playable or redirectable; bytes must first be copied into our storage.
- Routes: `GET /api/call-logs/:id/recording/meta` and tenant/branch/employee-scoped `GET /api/call-logs/:id/recording`.
- Frontend: the Call Logs page has a Recording column with a lazily fetched, authenticated blob player; the JWT is attached only to same-origin API requests and object URLs are revoked on unmount.
- Integration coverage verifies metadata does not leak locators, stored bytes are served with the expected content type, downloads are audited, provider-only recordings return 404, and another organization's employee receives 404.
- Storage is configured through `RECORDING_STORAGE_*` environment variables (see `.env.example`). No cloud credentials are present in this environment, so no live cloud-storage integration is claimed; the independent service layer is implemented and tested against a real local HTTP object prefix.

## Verification baseline
- Backend: 77 tests passing (run `npm test` to confirm the current count).
- Frontend: production build succeeds (run `npm run build --prefix frontend`).

## Current phase
- PHASE 4 — Reporting/analytics and reliable background jobs, then production readiness.

## Remaining work
- Copy provider recording bytes into configured object storage from the real provider webhook/callback flow once a provider account is provisioned.
- Reporting/analytics and employee performance views.
- Reliable background-job hardening, monitoring, backups, deployment, and CI/CD.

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
