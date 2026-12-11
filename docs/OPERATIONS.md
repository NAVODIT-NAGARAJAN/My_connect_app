# MY CONNECT Operations Runbook

## Runtime shape

- One Node process serves the API, Socket.IO, and (in production) the built frontend.
- MongoDB Atlas is the durable store; Socket.IO is transient delivery only.
- Configuration comes from environment variables only. See `backend/.env.example` for the full list; production requires a long `JWT_SECRET`, `MONGODB_URI`, and a `CORS_ORIGINS` allowlist.

## Deploy (container)

```bash
docker build -t myconnect .
docker run --rm -p 3000:3000 \
  -e NODE_ENV=production \
  -e MONGODB_URI="mongodb+srv://..." \
  -e JWT_SECRET="..." \
  -e CORS_ORIGINS="https://app.example.com" \
  -e TRUST_PROXY=true \
  myconnect
```

- The image runs as the unprivileged `node` user and contains no secrets.
- Put TLS termination in front (reverse proxy or platform ingress) and set `TRUST_PROXY=true` only when the proxy is trusted.
- After deploy, verify: `GET /health` → `200`, `GET /` serves the SPA, and the smoke check passes locally against a build:

```bash
cd backend && npm run smoke:static
```

## First administrator

```bash
cd backend
BOOTSTRAP_ADMIN_PASSWORD="..." npm run bootstrap
```

Read `BOOTSTRAP_ADMIN_PASSWORD` from the environment; never commit it.

## Monitoring

- `GET /health` (public): database state, uptime, memory. Returns 503 when MongoDB is disconnected. Configure an external uptime check on this path.
- `GET /api/operations/status` (org_admin / super_admin, authenticated): database state, uptime, memory, realtime connection count, follow-up reminder sweep status (last sweep time, delivered count, consecutive failures), and whether recording storage is configured (booleans only — never credentials or URLs).
- Application logs are structured JSON on stdout (`backend/utils/logger.js`); ship them to your log aggregator and alert on repeated `Follow-up reminder sweep failed` or realtime errors.

## Backups

- Use MongoDB Atlas automated backups (daily snapshots, PITR where available) for the `myconnect` database.
- Before any migration script (`cd backend && npm run migrate:tenant`), take a manual snapshot and record the snapshot id in the change ticket.
- Test restore quarterly: restore the latest snapshot into a scratch Atlas cluster, point a staging deploy at it, run `cd backend && npm test` against it, and confirm `/health` reports connected.
- Recording objects live in object storage; enable bucket versioning/replication per your retention policy. Database backups alone do not cover recording bytes.

## Background jobs

- Follow-up reminders sweep every 60 seconds, claim each reminder atomically (`reminderSentAt`), and never run overlapping sweeps.
- Watch `jobs.followUpReminders.consecutiveFailures` on the operations endpoint; a rising value means MongoDB or the realtime layer is unhealthy, not that reminders are being lost — due follow-ups are re-claimed on the next successful sweep.

## Security notes

- Provider and storage credentials are encrypted at rest where stored in MongoDB; environment secrets stay out of the image and repository.
- Recording provider URLs and storage keys are never returned by the API; playback goes through the tenant-scoped, audited `/api/call-logs/:id/recording` route.
- Rotate `JWT_SECRET` and telephony credentials on any suspected exposure; rotating the JWT secret invalidates all sessions and sockets.
