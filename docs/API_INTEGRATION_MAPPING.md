# MY CONNECT Flutter ↔ Backend API Integration Mapping

**Inspection phase:** Phase 1 — project inspection and API mapping  
**Inspected:** 2026-12-10  
**Scope:** Existing source only; no application code was changed during this phase.

## 1. Inspected architecture

### Mobile

- Flutter/Dart application under [`mobile-app/`](../mobile-app/).
- UI uses `material_ui` and a feature-based folder structure.
- Navigation is registered in [`mobile-app/lib/app/routes.dart`](../mobile-app/lib/app/routes.dart).
- There is currently no HTTP client, secure token storage, repository layer, API model serialization, Socket.IO client, or session bootstrap.
- Screens read demo data directly from static classes such as [`dashboard_demo_data.dart`](../mobile-app/lib/features/dashboard/data/dashboard_demo_data.dart), [`lead_demo_data.dart`](../mobile-app/lib/features/leads/data/lead_demo_data.dart), and the calling/follow-up/notification demo stores.
- The current login action only validates fields and navigates to `/dashboard`; it does not call a backend.

### Backend

- Node.js/CommonJS backend under [`backend/`](../backend/).
- Express application with Mongoose models and MongoDB persistence.
- JWT access tokens use `HS256`, configured issuer/audience, and a configured secret; see [`utils/tokens.js`](../backend/utils/tokens.js).
- Protected REST routes use `Authorization: Bearer <token>`; see [`middleware/authMiddleware.js`](../backend/middleware/authMiddleware.js).
- Role and tenant/branch authorization are enforced server-side using the current employee record, not only token claims.
- Socket.IO is initialized by the HTTP server and authenticates using `socket.handshake.auth.token`; see [`services/realtime.js`](../backend/services/realtime.js).
- Backend configuration is environment-driven; the server currently listens on `127.0.0.1` in [`server.js`](../backend/server.js), which is unsuitable for direct physical-device access without a deployment/proxy or a deliberate bind-address change.

## 2. Authentication and common API contract

### Login

| Item | Actual contract |
|---|---|
| Endpoint | `POST /api/auth/login` |
| Auth required | No; route is rate-limited |
| Request body | `{ employeeId: string, password: string, organizationCode?: string }` |
| Normalization | `employeeId` and optional `organizationCode` are uppercased by the backend |
| Success | `200 { message, token, employee }` |
| Employee fields | `id`, `employeeId`, `name`, `email`, `phone`, `role`, `organizationId`, `branchId`, `isActive`, `lastLoginAt` |
| Auth failure | `401 { message, code }`, e.g. `INVALID_TOKEN` is for token failures and login returns the actual authentication message |
| Validation failure | `400 { message, code: "VALIDATION_ERROR", details?: [...] }` |
| Token | JWT access token; expiration defaults to `1d` and is configurable |

The backend does not expose a refresh-token endpoint. Session restoration therefore means securely reusing the access token and calling a protected endpoint such as `GET /api/auth/me`; an expired or stale token must clear local credentials and return to login.

### Current-user endpoints

| Endpoint | Method | Auth | Response |
|---|---:|---|---|
| `/api/auth/me` | GET | Bearer | `{ user: { id, employeeId, name, role, organizationId, branchId } }` |
| `/api/auth/me/organization` | GET | Bearer | `{ organization }`; requires an organization-linked account |
| `/api/employee/profile` | GET | Bearer | Backward-compatible `{ message, user }`; it is a token/current-user projection, not a complete editable employee resource |
| `/api/employees/:id` | GET | Bearer | `{ employee }`; employees may only request their own record, administrators are scope-limited |

### Error format and status handling

The common backend error shape is `{ message, code, details? }`. Relevant statuses are:

- `400`: malformed input, invalid IDs, invalid enum/date/pagination, or validation failure.
- `401`: missing, invalid, expired, stale, or inactive-account authentication.
- `403`: authenticated but not authorized for the role, branch, or tenant.
- `404`: missing route or scoped record.
- `409`: duplicate record.
- `413`: oversized JSON payload.
- `429`: login rate limit.
- `500`: unexpected server error.

## 3. Required mobile module mapping

| Mobile module | Backend endpoint/event | HTTP method | Required data | Integration status |
|---|---|---:|---|---|
| Authentication | `/api/auth/login` | POST | `employeeId`, `password`, optional `organizationCode` | **Supported — Pending Flutter implementation** |
| Session/profile | `/api/auth/me`, `/api/employee/profile`, `/api/employees/:id` | GET | Bearer token; employee ID for the latter | **Supported — Pending Flutter implementation** |
| Dashboard | `/api/reports/overview` | GET | Bearer token; `organizationId` required for `super_admin`; optional `from`, `to`, `branchId` subject to role | **Partial — backend provides report totals, not the prototype's exact dashboard DTO or recent activity list** |
| Dashboard live refresh | `dashboard:metrics_updated` | Socket.IO event | Authenticated Socket.IO connection; event payload contains `metrics` (`customers`, `leads`, `openLeads`, `followUpsDue`, `callsToday`, etc.) | **Partial — event exists; Flutter client and complete dashboard mapping do not** |
| Leads list | `/api/leads` | GET | Bearer token; pagination `page`, `limit`; employee scope is automatic; optional `search`, `status`, `priority`, `source`, `customerId` | **Supported — response uses backend lead schema and server pagination; pending Flutter implementation** |
| Lead details | `/api/leads/:id` | GET | Bearer token; scoped lead ID | **Supported — pending Flutter implementation; customer data is returned as ID only unless separately fetched** |
| Lead create | `/api/leads` | POST | `title`, `customerId`, `source`; branch/assignment rules depend on role; employee creates for self scope | **Supported by backend; not currently required by the existing employee UI** |
| Lead update | `/api/leads/:id` | PATCH | Allowed lead fields: `title`, `description`, `status`, `priority`, `source`, `expectedValue`, `expectedCloseDate`, `lostReason`, plus restricted assignment/branch fields | **Supported — pending UI decision and Flutter implementation** |
| Lead assignment | `/api/leads/:id/assign` | POST | `assignedTo` optional ObjectId; administrator/manager roles only | **Backend-supported but not an employee mobile operation** |
| Calling initiation/control | No employee call-initiation route exists | — | No actual mobile call request contract is implemented | **Backend Support Missing** |
| Calling status | `call:incoming`, `call:ringing`, `call:answered`, `call:completed`, `call:missed`, `call:failed` | Socket.IO events | Authenticated Socket.IO connection; payload `{ call: safeCallLog, eventId }`; delivery is scoped by verified organization/branch/employee rooms | **Partial — events exist, but no mobile call control and no Flutter realtime client** |
| Incoming call accept/decline | No employee accept/decline endpoint or Socket.IO command exists | — | No actual contract | **Backend Support Missing** |
| Call disposition | No disposition endpoint/model/route exists | — | Prototype fields (`callId`, outcome, notes, next follow-up) have no backend contract | **Backend Support Missing** |
| Call log list/history | `/api/call-logs` | GET | Bearer token; employees are automatically restricted to `employeeId = req.user.id`; optional `page`, `limit`, `direction`, `status`, `customerId`, `leadId`, `search`, `from`, `to` | **Supported for call metadata — pending Flutter implementation** |
| Call history detail | `/api/call-logs/:id` | GET | Bearer token; scoped call-log ID | **Supported for call metadata — pending Flutter implementation** |
| Recording metadata | `/api/call-logs/:id/recording/meta` | GET | Bearer token; scoped call-log ID | **Supported server-side; employee UI must follow returned authorization/availability and must not use provider URLs** |
| Recording bytes | `/api/call-logs/:id/recording` | GET | Bearer token; scoped call-log ID; backend performs audited delivery | **Supported server-side; not required for employee playback unless policy explicitly permits it** |
| Call log manual create/update | `/api/call-logs`, `/api/call-logs/:id` | POST/PUT | `super_admin`/`org_admin` only; provider, providerCallId, direction, optional numbers/status/timestamps | **Not an employee mobile operation; does not replace call initiation** |
| Follow-up list | `/api/follow-ups` | GET | Bearer token; `page`, `limit`; employee scope is automatic; optional `leadId`, `status`, `channel`, `from`, `to` | **Supported — pending Flutter implementation** |
| Follow-up details | `/api/follow-ups/:id` | GET | Bearer token; scoped follow-up ID | **Supported — pending Flutter implementation** |
| Follow-up create | `/api/follow-ups` | POST | `leadId`, `scheduledAt`, `channel`, `subject`; optional `assignedTo`, `notes`, `outcome` subject to role rules | **Supported — pending Flutter implementation** |
| Follow-up update/complete/reschedule | `/api/follow-ups/:id` | PATCH | Allowed fields include `scheduledAt`, `channel`, `subject`, `status`, `notes`, `outcome`, and restricted reassignment | **Supported — pending Flutter implementation** |
| Follow-up cancel | `/api/follow-ups/:id` | DELETE | Optional `outcome`; administrator/manager roles only | **Supported server-side; employee cancellation is not permitted by backend** |
| Follow-up realtime | `followup:created`, `followup:reminder`, `followup:updated`, `followup:completed` | Socket.IO events | Authenticated scoped connection; event payload contains follow-up data | **Partial — event exists; no Flutter client** |
| Notifications list/read | No notification REST resource or read/unread endpoint exists | — | No backend notification model, list route, or mark-read contract found | **Backend Support Missing** |
| Notification realtime | `notification:new` is part of the frontend event type map, but no backend emitter/model/route was found in the inspected source | Socket.IO event | No verified payload contract beyond frontend type declaration | **Backend Support Missing / Unverified** |
| Push notifications/FCM | No FCM dependency, token registration route, or push service found | — | No actual contract | **Backend Support Missing** |
| Profile display | `/api/auth/me` or `/api/employees/:id` | GET | Bearer token; employee ID only for employee resource route | **Supported — pending Flutter implementation** |
| Profile update | `/api/employees/:id` | PATCH | `name`, `email`, `phone`, `password`, `isActive`, role/branch fields subject to administrator role rules | **Partial — backend does not provide an employee self-update route; do not expose administrator-only fields to employee UI** |

## 4. REST route inventory relevant to mobile

All paths below are mounted by [`backend/app.js`](../backend/app.js). Routes not marked public require a bearer token.

### Public/authentication

- `POST /api/auth/login`
- `GET /health`
- `GET /`

### Authenticated employee-readable resources

- `GET /api/auth/me`
- `GET /api/auth/me/organization`
- `GET /api/employee/profile`
- `GET /api/employees/:id`
- `GET /api/leads`
- `GET /api/leads/:id`
- `GET /api/customers`
- `GET /api/customers/:id`
- `GET /api/follow-ups`
- `GET /api/follow-ups/:id`
- `GET /api/call-logs`
- `GET /api/call-logs/:id`
- `GET /api/call-logs/:id/recording/meta`
- `GET /api/call-logs/:id/recording`
- `GET /api/reports/overview`
- `GET /api/telephony/config`

The backend automatically applies tenant, branch, assignment, ownership, and employee filters. Flutter must not attempt to widen those scopes by sending another employee/branch/organization ID.

### Authenticated write resources available to some roles

- `PATCH /api/employees/:id`
- `PATCH /api/leads/:id`
- `POST /api/leads`
- `POST /api/leads/:id/assign`
- `POST /api/follow-ups`
- `PATCH /api/follow-ups/:id`
- `DELETE /api/follow-ups/:id`
- `POST /api/customers`
- `PATCH /api/customers/:id`
- `DELETE /api/customers/:id`

### Administrator-only or non-mobile operational routes

- Organization and branch administration routes.
- Telephony configuration creation/update/deactivation.
- Manual call-log creation/update, restricted to `super_admin`/`org_admin`.
- Telephony provider webhooks under `/api/telephony/webhooks/:organizationId/:provider`; these are provider callbacks, not Flutter APIs.
- Operations status route for `super_admin`/`org_admin`.

## 5. Socket.IO contract

### Connection

- Socket.IO is served from the backend HTTP origin; there is no separate socket URL in the backend.
- Client authentication must send `{ auth: { token: accessToken } }`.
- Supported transports are `websocket` and `polling`.
- The server verifies the JWT and reloads the current employee before accepting the connection.
- The server may emit `session:revoked` and disconnect when the account becomes inactive, is deleted, or the organization claim becomes stale.

### Server-to-client events emitted by inspected backend code

- `session:revoked`
- `employee:online`
- `employee:offline`
- `employee:availability_changed`
- `call:incoming`
- `call:ringing`
- `call:answered`
- `call:completed`
- `call:missed`
- `call:failed`
- `lead:created`
- `lead:updated`
- `lead:assigned`
- `customer:created`
- `customer:updated`
- `followup:created`
- `followup:reminder`
- `followup:updated`
- `followup:completed`
- `dashboard:metrics_updated`

The inspected backend does not emit `notification:new` in the current implementation, despite the frontend TypeScript type map declaring it.

### Client-to-server events

- `availability:set(value, callback)` with one of `online`, `away`, `busy`, `offline`.
- `workspace:join(organizationId, callback)` is only allowed for `super_admin`.
- `workspace:leave(organizationId, callback)` is only allowed for `super_admin`.

An employee mobile client should not attempt workspace room manipulation. Employee room membership is assigned from the verified identity by the server.

## 6. Data-model compatibility notes

1. The Flutter prototype uses display-oriented lead values such as `LEAD001`, `New`, `Follow-up`, and customer names embedded in the lead model. The backend lead uses MongoDB ObjectId `id`, lowercase enum values (`new`, `contacted`, `qualified`, `proposal`, `won`, `lost`), a required `customerId`, and a separate Customer resource. A mapping/adapter is required; demo values must not be sent to the backend.
2. The Flutter prototype displays an employee extension, but the inspected `Employee` model has no extension field. The telephony configuration exposes organization-level incoming/outgoing numbers, not employee extensions. The mobile dashboard/calling UI cannot show a server-backed extension until a backend contract/model supplies one.
3. Flutter call dispositions (`interested`, `notInterested`, `callBackLater`, `noAnswer`, `busy`, `converted`, `wrongNumber`) have no corresponding backend model, enum, or endpoint. No client-side claim of persistence is valid.
4. Flutter follow-ups use `callId` and a two-value pending/completed status. Backend follow-ups require `leadId`, `scheduledAt`, `channel`, `subject`, and use statuses `scheduled`, `in_progress`, `completed`, `cancelled`, `missed`. The follow-up UI/model must be adapted to the actual backend contract.
5. Backend call logs have statuses `initiated`, `ringing`, `answered`, `completed`, `missed`, `busy`, `failed`, `cancelled`; Flutter currently uses `connecting`, `active`, and `ended`. An adapter is required for display only, and real call state cannot be created from the current mobile UI.
6. Call-log safe responses intentionally omit recording locators. Flutter must never construct playback URLs from provider data.

## 7. Backend support gaps and smallest required changes

### Required before full employee calling/disposition integration

1. **Employee call control:** add an authenticated, employee-scoped call initiation/control contract backed by the selected telephony adapter. It must create or correlate a call log, validate the employee/lead/customer scope, and define accept/decline/cancel behavior. This is separate from provider webhook ingestion.
2. **Disposition persistence:** add a call-disposition model and route(s), including the permitted outcome enum, notes, call association, employee/tenant scope, idempotency/duplicate handling, and optional follow-up creation rules. This must define whether a disposition is a separate resource or an extension of `CallLog`.
3. **Employee telephony identity:** expose an authorized employee extension/SIP/WebRTC identity or an explicit server-mediated call mechanism. Do not infer an extension from the current prototype.

### Required before backend-backed notifications

4. **Notification resource:** add a tenant/employee-scoped notification model and REST routes for list, mark-one-read, and mark-all-read, or document another durable notification contract.
5. **Push registration:** add authenticated device-token registration/revocation and a backend push delivery implementation if FCM is intended.
6. **Realtime notification emitter:** implement and document `notification:new` only if realtime notifications are part of the supported product contract.

### Not required for the first supported mobile slice

- Mobile employee creation, organization administration, branch administration, telephony configuration management, reports administration, recording playback, and operations status should remain out of the employee mobile scope unless product requirements explicitly expand it.

## 8. Phase 1 conclusion

The first safe implementation slice is:

1. Add configurable Flutter API infrastructure and secure access-token storage.
2. Integrate real login/session restoration/profile retrieval.
3. Integrate read-only dashboard/report totals using the actual reporting contract, with an explicit adapter and no fabricated recent activities.
4. Integrate scoped lead/customer reads and lead detail display using actual backend IDs and separate customer lookup where needed.
5. Integrate follow-up list and supported create/update/complete operations after adapting the model to the backend required fields.
6. Integrate call-history reads and Socket.IO status listening only; do not label calling or disposition as functional until the backend gaps above are implemented.
7. Leave notifications as **Backend Support Missing** until a real backend contract exists.

No backend or Flutter application code was changed in Phase 1 beyond this mapping document.
