# Phase 5 — `/api/v1` Endpoint Inventory & RBAC Matrix

**Scope:** Phase 1 Commercial MVP (`FR-01` – `FR-17`)  
**Rule:** Every endpoint enforces authentication (`Auth`), permission (`Perm`), tenant/property scope, and Zod validation.

---

## 1. Auth & Staff Access (`FR-14`, `FR-17`)

| Method & Path | Perm / Scope | Idempotent | Summary & Key Fields |
|---|---|---|---|
| `POST /api/v1/auth/register` | Public | — | Register org + owner (`orgName`, `mode`, `fullName`, `email`, `password`) |
| `POST /api/v1/auth/login` | Public | — | Login via email/phone + password; sets `HttpOnly` cookies |
| `POST /api/v1/auth/logout` | Authenticated | — | Invalidates current Redis session & clears cookies |
| `POST /api/v1/auth/refresh` | Cookie | — | Rotates refresh token; detects reuse |
| `GET /api/v1/auth/me` | Authenticated | — | Returns active user, org, role, and `propertyIds[]` |
| `GET /api/v1/staff` | `staff:read` (Org) | — | Paginated staff list + roles + property scopes |
| `POST /api/v1/staff/invite` | `staff:write` (Org) | — | Invite staff (`email`, `role`, `propertyScopeType`, `propertyIds[]`) |
| `PATCH /api/v1/staff/:userId/scope` | `staff:write` (Org) | — | Update role or property scopes |
| `POST /api/v1/staff/:userId/revoke` | `staff:write` (Org) | — | Revoke staff access & immediately invalidate Redis sessions |

---

## 2. Organizations, Properties, Rooms & Beds (`FR-01`, `FR-02`)

| Method & Path | Perm / Scope | Idempotent | Summary & Key Fields |
|---|---|---|---|
| `GET /api/v1/organizations/current` | `org:read` | — | Org profile, mode, timezone, notice policy |
| `PATCH /api/v1/organizations/current` | `org:write` | — | Update org settings |
| `GET /api/v1/properties` | `properties:read` | — | Paginated properties within authorized scope |
| `POST /api/v1/properties` | `properties:write` | — | Create property (`name`, `code`, `address`, `noticePeriodDays`) |
| `POST /api/v1/properties/:id/archive` | `properties:write` | — | Archive property (never hard-delete active history) |
| `GET /api/v1/properties/:id/hierarchy` | `properties:read` | — | Buildings → Floors → Rooms → Beds tree |
| `POST /api/v1/properties/:id/rooms` | `rooms:write` | — | Create room (`floorId`, `roomNumber`, `roomType`, `physicalCapacity`, `baseRate`) |
| `GET /api/v1/properties/:id/beds` | `beds:read` | — | Occupancy board list (filter by `status`, `isSellable`, `floorId`) |
| `POST /api/v1/properties/:id/beds` | `beds:write` | — | Create bed (`roomId`, `bedCode`, `monthlyRate`, `isSellable`) |
| `PATCH /api/v1/beds/:bedId/status` | `beds:write` | — | Transition bed (`vacant`, `cleaning`, `maintenance`) |

---

## 3. Residents, Imports, Stays & Allocations (`FR-03`, `FR-04`, `FR-05`, `FR-06`)

| Method & Path | Perm / Scope | Idempotent | Summary & Key Fields |
|---|---|---|---|
| `GET /api/v1/residents` | `residents:read` | — | Paginated residents (`propertyId`, `status`, `search`) |
| `POST /api/v1/residents` | `residents:write` | — | Create/onboard resident (`fullName`, `phone`, `emergencyContact`) |
| `POST /api/v1/residents/:id/documents/upload-url` | `residents:write` | — | Pre-signed S3 upload URL (`docType`, `contentType`, `sizeBytes`) |
| `GET /api/v1/residents/:id/documents/:docId/url` | `residents:read` (or own) | — | Short-lived pre-signed download URL (audited) |
| `POST /api/v1/imports/dry-run` | `imports:write` | — | Upload CSV/Excel; returns valid/invalid row preview |
| `POST /api/v1/imports/:batchId/commit` | `imports:write` | **Required** | Commits valid rows + opening balances idempotently |
| `POST /api/v1/allocations` | `allocations:write` | **Required** | Reserve or assign bed (`stayId`, `bedId`, `startDate`, `rate`, `mode`) |
| `POST /api/v1/allocations/:id/transfer` | `allocations:write` | **Required** | Atomic mid-stay bed transfer (`targetBedId`, `effectiveDate`, `reason`) |
| `POST /api/v1/stays/:stayId/check-in` | `allocations:write` | — | Confirm arrival, keys issued, start billing once |
| `POST /api/v1/stays/:stayId/cancel` | `allocations:write` | — | Cancel reservation & release bed hold |

---

## 4. Billing, Payments, Ledger, Checkout & Expenses (`FR-07` – `FR-11`)

| Method & Path | Perm / Scope | Idempotent | Summary & Key Fields |
|---|---|---|---|
| `POST /api/v1/billing/runs` | `billing:write` | **Required** | Enqueue cycle invoice generation (`propertyId`, `billingCycle`) |
| `GET /api/v1/invoices` | `billing:read` (or own) | — | Paginated invoices (`status`, `billingCycle`, `stayId`) |
| `GET /api/v1/invoices/:id/pdf` | `billing:read` (or own) | — | Pre-signed PDF invoice download |
| `POST /api/v1/payments/online/initiate` | `payments:initiate` | **Required** | Create gateway order (`stayId`, `invoiceId?`, `amount`) |
| `POST /api/v1/webhooks/payments/:provider` | Signature | Event ID | Inbound gateway webhook (HMAC verified + deduplicated) |
| `POST /api/v1/payments/offline` | `payments:record` | **Required** | Record cash/UPI/bank transfer + optional proof S3 key |
| `POST /api/v1/payments/:id/approve` | `payments:reconcile` | — | Approve/reject offline payment proof |
| `GET /api/v1/payments/:id/receipt` | `payments:read` (or own) | — | Downloadable PDF receipt |
| `GET /api/v1/stays/:stayId/ledger` | `ledger:read` (or own) | — | Cursor-paginated append-only ledger + balance summary |
| `POST /api/v1/stays/:stayId/checkout-notice` | `checkout:write` (or own) | — | Timestamp notice & compute planned departure date |
| `POST /api/v1/checkouts/:id/settle` | `settlements:write` | **Required** | Finalize deductions, record refund, release bed on exit |
| `GET /api/v1/expenses` / `POST /api/v1/expenses` | `expenses:read/write` | — | List & record property expenses (`category`, `vendor`, `amount`) |

---

## 5. Maintenance, Notifications, Portal, Dashboard & SaaS (`FR-12` – `FR-17`)

| Method & Path | Perm / Scope | Idempotent | Summary & Key Fields |
|---|---|---|---|
| `GET /api/v1/tickets` / `POST /api/v1/tickets` | `tickets:read/create` (or own) | — | List & submit maintenance tickets |
| `PATCH /api/v1/tickets/:id` | `tickets:manage` | — | Assign, prioritize, update status, close/reopen |
| `POST /api/v1/announcements` | `notifications:write` | — | Send targeted property/role notice |
| `GET /api/v1/portal/summary` | `Resident` (own) | — | Resident home: room, dues, open tickets, recent notices |
| `GET /api/v1/reports/command-center` | `reports:read` | — | Sellable beds, arrivals, departures, overdue dues, open tickets |
| `GET /api/v1/reports/finance/export` | `reports:export` | — | Filtered CSV / Excel / PDF finance export |
| `GET /api/v1/subscriptions/current` | `org:read` | — | Plan limits, current usage, grace period status |
| `POST /api/v1/organizations/export` | `org:export` | — | Full scoped data export (available even in grace period) |
| `GET /api/v1/health/live` & `/health/ready` | Public | — | Liveness & DB/Redis readiness checks (no secrets) |
