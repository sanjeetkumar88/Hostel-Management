# HostelOS — India-First Hostel & PG Management System

Multi-tenant SaaS platform (Phase 1 Commercial MVP) for managing hostels, PGs, co-living spaces, and student residences. Built as a feature-based **Modular Monolith** with strict tenant isolation, atomic bed allocation, exact integer-paise INR accounting, and role-scoped portals.

---

## 1. Tech Stack

- **Framework:** Next.js 15 (App Router, SSR + SSG + ISR) with React 19 & TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4 (mobile-first from `375px`, dark mode support, WCAG 2.2 AA focus/contrast)
- **Database:** PostgreSQL 16 (Drizzle ORM + `pg`, `btree_gist` exclusion constraints, `NUMERIC(12,2)` INR columns)
- **Auth & Sessions:** JWT Access Tokens (15m) + Rotating Refresh Tokens (7d) stored in PostgreSQL (`refresh_tokens`, `user_revocations`) with Argon2id password hashing and PostgreSQL-backed rate limiting (`rate_limits`)
- **Payments:** Razorpay Orders API + Checkout + HMAC-SHA256 verification & on-demand reconciliation, plus Cash/Offline UPI/Bank Transfer collection
- **Storage:** Cloudinary signed `authenticated` uploads (PDF, JPG, PNG ≤ 5 MB) with mock fallback in local dev
- **CI/CD:** GitHub Actions (ESLint, TypeScript, Vitest, clean-room Postgres migrations, Gitleaks, CodeQL, Trivy, Syft SBOM, Cosign, Vercel deploy)

---

## 2. Feature Overview Table

| Feature Area | Module (`src/modules/`) | UI Routes | Key API Endpoints (`/api/v1/...`) |
|---|---|---|---|
| **Auth, Sessions & Rate Limiting** | `auth` | `/login`, `/register` | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| **Organizations & Settings** | `organizations`, `subscriptions` | `/dashboard/settings`, `/pricing` | `GET/PATCH /organizations/current`, `GET /organizations/export`, `GET /subscriptions/current` |
| **Staff & Property-Scoped RBAC** | `staff` | `/dashboard/staff` | `GET /staff`, `POST /staff/invite`, `PATCH /staff/[userId]/scope`, `POST /staff/[userId]/revoke` |
| **Property & Hierarchy Setup** | `properties`, `rooms`, `beds` | `/dashboard/properties`, `/dashboard/properties/[id]` | `GET/POST /properties`, `POST /properties/[id]/archive`, `GET/POST /properties/[id]/buildings\|floors\|blocks\|room-types\|rooms\|beds` |
| **Visual Occupancy Board** | `beds`, `allocations` | `/dashboard/occupancy` | `GET /properties/[id]/beds`, `PATCH /beds/[bedId]/status` |
| **Residents & KYC Onboarding** | `residents` | `/dashboard/residents` | `GET/POST /residents`, `POST /residents/[id]/documents/upload-signature`, `GET/POST /residents/[id]/documents` |
| **Atomic Bed Allocations & Stays** | `allocations` | `/dashboard/allocations` | `GET/POST /allocations`, `POST /allocations/[id]/transfer`, `POST /stays/[stayId]/check-in`, `POST /stays/[stayId]/cancel`, `POST /stays/[stayId]/checkout-notice` |
| **Bulk CSV Imports** | `imports` | `/dashboard/imports` | `POST /imports/dry-run`, `GET /imports/[batchId]`, `POST /imports/[batchId]/commit`, `POST /imports/inventory/dry-run`, `POST /imports/inventory/commit` |
| **Billing, Invoices & Late Fees** | `billing` | `/dashboard/finance` | `GET /invoices`, `POST /billing/runs`, `POST /billing/late-fees` |
| **Payments & Webhooks** | `payments` | `/dashboard/finance` | `GET /payments`, `POST /payments/offline`, `POST /payments/online/initiate`, `POST /payments/online/verify`, `POST /payments/[id]/approve`, `POST /payments/[id]/reconcile`, `POST /webhooks/payments/[provider]` |
| **Resident Ledger & Settlements** | `ledger`, `settlements` | `/dashboard/finance` | `GET /stays/[stayId]/ledger`, `POST /checkouts/[id]/settle` |
| **Expenses** | `expenses` | `/dashboard/finance` | `GET/POST /expenses` |
| **Maintenance Tickets** | `maintenance` | `/dashboard/maintenance` | `GET/POST /tickets`, `GET/PATCH /tickets/[id]` |
| **Announcements & Notices** | `notifications` | `/dashboard/announcements` | `GET/POST /announcements` |
| **Command Center & Global Search** | `reports`, `audit` | `/dashboard` | `GET /reports/command-center`, `GET /reports/search`, `GET /reports/finance/export` |
| **Resident Self-Service Portal** | `portal` | `/portal` | `GET /portal/summary` |
| **Platform Super Admin** | `platform` | `/platform` | `GET/POST /platform/organizations`, `PATCH /platform/organizations/[id]` |
| **Health Probes** | — | — | `GET /health/live`, `GET /health/ready` |

---

## 3. Feature Details

### 3.1 Authentication, Sessions & Multi-Tenant RBAC (`auth`, `staff`, `organizations`)
- **Cookie-based JWT + Rotating Refresh Tokens:** 15-minute access tokens (`HttpOnly`, `SameSite=Lax`) paired with 7-day refresh tokens hashed in `refresh_tokens`. Token reuse triggers immediate revocation.
- **Immediate Revocation:** Revoking a staff member (`POST /api/v1/staff/[userId]/revoke`) writes a watermark timestamp in `user_revocations`, invalidating active sessions immediately.
- **Role & Property Scope:** Supports `owner`, `admin`, `warden`, `accountant`, `maintenance`, `resident`, and `platform_super_admin`. Staff can be scoped to `all` properties or `selected` `property_ids[]`.
- **Login & Registration UX:** `/login` includes `autoFocus`, Show/Hide password toggle, DPDPA 2023 consent validation, Forgot Password guidance, visible error banners, and Role Portal links.

### 3.2 Property Hierarchy & Visual Occupancy Board (`properties`, `rooms`, `beds`)
- **5-Level Hierarchy:** Organization → Property → Building → Floor → Block (optional) → Room → Bed, with Room Types (`base_monthly_rate`, `default_deposit`, `max_occupancy`).
- **Visual Occupancy Board (`/dashboard/occupancy`):** Floor → Room → Bed tile grid displaying bed state with **icon + text + color** (`Vacant`, `Occupied`, `Reserved`, `Cleaning`, `Maintenance`, `Blocked`), physical vs. sellable capacity counts, and a click-to-open bed detail modal with resident contact and quick actions.

### 3.3 Guided Resident Onboarding & KYC (`residents`)
- **5-Step Onboarding Stepper (`/dashboard/residents`):** Details → Documents → Bed & Rent → Deposit → Review, with `localStorage` autosave/resume, inline validation, and preserved inputs on error.
- **Private KYC Uploads:** Cloudinary signed `authenticated` upload parameters (`POST /api/v1/residents/[id]/documents/upload-signature`) for PDF/JPG/PNG (≤ 5 MB) stored in `resident_documents` with verification status (`pending`, `verified`, `rejected`).

### 3.4 Atomic Bed Allocations, Transfers & Check-In (`allocations`)
- **Zero Double-Booking Guarantee:** Bed reservations and allocations run inside a PostgreSQL transaction using `SELECT ... FOR UPDATE` row locking on `beds` **plus** a database-level `btree_gist` exclusion constraint (`excl_bed_allocations_no_overlap`) on `(bed_id WITH =, stay_period WITH &&)` for `('reserved', 'active')` rows.
- **Full Lifecycle:** Reserve bed → Check-in (`active`) → Transfer bed (closes old allocation and opens new allocation atomically) → Checkout notice → Checkout & deposit settlement.

### 3.5 Billing, Proration, Ledger & Settlements (`billing`, `ledger`, `payments`, `settlements`, `expenses`)
- **Integer-Paise Monetary Math:** All money inputs are parsed from decimal strings into integer paise (`toPaise`) to avoid floating-point rounding bugs (`0.1 + 0.2`, `1.005`), and persisted as `NUMERIC(12,2)`.
- **Prorated Billing & Sequential Invoices:** Mid-month check-ins, transfers, and checkouts are prorated inclusively (`daysOccupied / daysInMonth`) with per-stay discounts, per-organization sequential invoice numbers (`INV-YYYY-XXXXXX` via `invoice_sequences`), and idempotent `(stay_id, billing_cycle)` uniqueness.
- **On-Demand Late Fees:** Applied after `dueDate` passes via `POST /api/v1/billing/late-fees` rather than during initial cycle generation.
- **Immutable Ledger & Deposit Separation:** `ledger_entries` is append-only and separates `receivable` from `deposit_liability` (security deposits are never counted as operating revenue).
- **Payments & Reconciliation:** Supports Razorpay Checkout (order creation, HMAC-SHA256 signature verification, webhook deduplication via `webhook_events`, and on-demand status sync) as well as offline Cash/UPI/Bank payments with optional maker-checker approval.
- **Deposit Settlement:** Refunds are strictly capped at `collectedDeposit - unpaidDues - damageDeducted` with no fallback to `security_deposit_agreed`.

### 3.6 Operations, Imports, Command Center & Portals
- **Bulk CSV Imports (`imports`):** Two-phase `dry-run` → `commit` workflow for residents/opening balances and property/room/bed inventory, tracking row-level errors in `import_staging_rows`.
- **Command Center (`/dashboard`):** Surfaces today's action counts (`Open / Overdue Dues`, `Arrivals & Departures`, `Open Maintenance`, `Unmatched / Pending Pay`), data scope, IST refresh timestamp, `Ctrl+K` Global Search (`/api/v1/reports/search`), `+ Quick Add` menu, and dark mode toggle.
- **Maintenance & Announcements:** Ticket lifecycle (`open` → `in_progress` → `resolved` → `closed`) with `ticket_events` audit history, plus property-scoped announcements.
- **Resident Portal (`/portal`) & Platform Admin (`/platform`):** Resident self-service summary (assigned bed, net dues, deposit held, invoices, announcements) and Platform Super Admin organization provisioning/suspension.

---

## 4. Database Design (`PostgreSQL 16` + `Drizzle ORM`)

Schema defined in [schema.ts](file:///c:/Users/sanjeet%20kumar/Desktop/Hostel-Management/src/infrastructure/database/schema.ts) and evolved via 10 deterministic SQL migrations in [src/infrastructure/database/migrations/](file:///c:/Users/sanjeet%20kumar/Desktop/Hostel-Management/src/infrastructure/database/migrations/).

### 4.1 Core Integrity Principles
- **Multi-Tenant Scoping:** Every tenant-owned table includes `organization_id` (and `property_id` where property-scoped). Composite indexes lead with `(organization_id, ...)`.
- **Bed Concurrency:** `bed_allocations` enforces `EXCLUDE USING gist (bed_id WITH =, tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&) WHERE (status IN ('reserved', 'active'))`.
- **Financial Immutability:** `ledger_entries`, `audit_logs`, `webhook_events`, and `idempotency_keys` are append-only.
- **Idempotency:** `idempotency_keys` is scoped by `(organization_id, user_id, endpoint, idempotency_key)` with payload hash conflict detection (`409 Conflict`).

### 4.2 Database Tables by Domain (37 Tables)

| Domain | Table | Purpose & Key Constraints |
|---|---|---|
| **Platform & Auth** | `platform_admins` | Platform-level super admin credentials (`email` unique) |
| | `organizations` | Tenant root (`slug` unique, `status`, `plan_tier`) |
| | `users` | Staff & resident accounts (`(organization_id, email)` unique, Argon2id `password_hash`) |
| | `staff_memberships` | Role & property scope (`all` vs `selected` `property_ids[]`, `revoked_at`) |
| | `refresh_tokens` | Rotating hashed refresh tokens (`token_hash` unique, `revoked_at`) |
| | `user_revocations` | Immediate session revocation watermark (`user_id` PK, `revoked_before`) |
| | `rate_limits` | PostgreSQL-backed rate-limit counters & lockouts (`key` PK, `attempts`, `locked_until`) |
| **Inventory** | `properties` | Hostel/PG properties (`(organization_id, code)` unique, `archived_at`) |
| | `buildings` | Buildings per property (`(property_id, code)` unique) |
| | `floors` | Floors per building (`(building_id, floor_number)` unique) |
| | `blocks` | Optional wings/blocks per floor |
| | `room_types` | Sharing templates (`base_monthly_rate`, `default_deposit`, `max_occupancy`) |
| | `rooms` | Physical rooms (`(property_id, room_number)` unique) |
| | `beds` | Sellable/physical bed units (`(room_id, bed_code)` unique, `status`, `is_sellable`) |
| **Residents & Stays** | `residents` | Resident profiles (`(organization_id, phone)` unique, `kyc_status`) |
| | `resident_documents` | Private KYC document metadata (`storage_key`, `status`, `verified_by`) |
| | `stays` | Stay lifecycle (`status`, `agreed_monthly_rent`, `security_deposit_agreed`, `check_in_at`, `actual_checkout_at`) |
| | `bed_allocations` | Bed assignments/transfers (`GiST` non-overlap exclusion constraint on active/reserved stays) |
| **Bulk Imports** | `import_batches` | CSV dry-run/commit batch headers (`kind`, `status`, `total_rows`, `error_rows`) |
| | `import_staging_rows` | Per-row validation & commit status (`row_number`, `raw_payload`, `error_message`) |
| **Billing & Ledger** | `ledger_entries` | Append-only double-entry-style resident ledger (`receivable` vs `deposit_liability`) |
| | `billing_runs` | Monthly billing cycle audit records (`(organization_id, property_id, billing_cycle)` unique) |
| | `invoice_sequences` | Per-organization yearly invoice counter (`(organization_id, year)` PK) |
| | `invoices` | Issued invoices (`(organization_id, invoice_number)` unique, `(stay_id, billing_cycle)` unique) |
| | `invoice_line_items` | Proration, rent, discount, and late-fee line items per invoice |
| **Payments & Checkout** | `payments` | Online & offline payments (`(organization_id, receipt_number)` unique, `provider_payment_id`) |
| | `payment_allocations` | Links payments to specific invoices (`(payment_id, invoice_id)` unique) |
| | `webhook_events` | Provider webhook deduplication (`(provider, provider_event_id)` unique) |
| | `checkout_notices` | Resident move-out notices (`intended_checkout_date`, `status`) |
| | `deposit_settlements` | Final move-out settlement (`collected_deposit`, `unpaid_dues`, `damage_deducted`, `refund_amount`) |
| | `expenses` | Property operating expenses (`category`, `amount`, `incurred_on`) |
| **Operations & Governance** | `maintenance_tickets` | Resident/staff issues (`category`, `priority`, `status`) |
| | `ticket_events` | Immutable ticket status/comment history |
| | `notifications` | Announcements & notice board records |
| | `subscriptions` | SaaS plan & billing status per organization |
| | `audit_logs` | Immutable security & financial audit trail |
| | `idempotency_keys` | API mutation idempotency cache (`(organization_id, user_id, endpoint, idempotency_key)` unique) |

### 4.3 Applied SQL Migrations
`0001_sprint1_core_platform.sql` → `0002_fr01_fr02_inventory.sql` → `0003_module2_residents_allocations.sql` → `0004_module2_imports_and_opening_balances.sql` → `0005_module3_finance_core.sql` → `0006_module4_ops_comms_saas.sql` → `0007_platform_super_admin.sql` → `0008_historical_import_columns.sql` → `0009_perf_created_at_indexes.sql` → `0010_pg_sessions_ratelimit_billing_v2.sql`.

---

## 5. Rate Limiting & API Protection

Rate limiting is implemented in [rate-limit.ts](file:///c:/Users/sanjeet%20kumar/Desktop/Hostel-Management/src/shared/http/rate-limit.ts) using a transactional `SELECT ... FOR UPDATE` row lock on the PostgreSQL `rate_limits` table and returns `429 Too Many Requests` with a `Retry-After` header:

| Endpoint | Rate Limited? | Policy |
|---|---|---|
| `POST /api/v1/auth/login` | **Yes** | **8 attempts / 15 min (`900s`)** per `(IP, email)` with **15 min (`900s`) lockout**; cleared on successful login |
| `POST /api/v1/auth/register` | **Yes** | **5 attempts / 15 min (`900s`)** per `IP` with **15 min (`900s`) lockout** |
| `POST /api/v1/auth/refresh`, payments, imports, exports, general APIs | **No** *(Planned)* | Not yet wired to `enforceRateLimit`; protected by JWT auth, RBAC, and `Idempotency-Key` |

---

## 6. Demo Logins (Seeded via `npm run seed:demo`)

| Role | Email | Password | Portal Scope |
|---|---|---|---|
| **PG Owner** | `owner@sunrisedemo.in` | `DemoOwner#2026!` | Full org, properties, billing, expenses, staff, CSV imports |
| **Warden** | `warden@sunrisedemo.in` | `DemoWarden#2026!` | Occupancy board, bed transfers, checkout/settlement, dues & cash collection, tickets |
| **Resident** | `resident@sunrisedemo.in` | `DemoResident#2026!` | Resident portal (`/portal`) — own stay, dues, receipts |

*(Note: Platform Super Admin must be seeded explicitly via `npm run seed:platform` using a non-default `PLATFORM_ADMIN_PASSWORD` in production; default seed passwords are blocked when `NODE_ENV=production`.)*

---

## 7. Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | **Yes** | PostgreSQL 16 connection string (`?sslmode=require` for hosted DBs like `db.prisma.io`) |
| `JWT_ACCESS_SECRET` | **Yes** | 32+ character secret for signing 15m access tokens |
| `JWT_REFRESH_SECRET` | **Yes** | 32+ character secret for signing 7d refresh tokens |
| `APP_URL` | Yes | Public app URL (e.g. `https://your-app.vercel.app`) for CORS & links |
| `COOKIE_SECURE` | Yes | `"true"` in HTTPS production, `"false"` on `http://localhost:3000` |
| `PAYMENT_PROVIDER` | Optional | `"mock"` or `"razorpay"` (auto-uses Razorpay if keys are set) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay API Key ID |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay API Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay webhook HMAC secret |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name for private KYC uploads |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |
| `PLATFORM_ADMIN_EMAIL` | Seed only | Email for `npm run seed:platform` |
| `PLATFORM_ADMIN_PASSWORD` | Seed only | Strong non-default password for `npm run seed:platform` |

---

## 8. Local Setup, Migrations & Tests

```bash
# 1. Install dependencies
npm ci

# 2. Configure .env (set DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET)

# 3. Apply all SQL migrations (0001 through 0010)
npm run db:migrate

# 4. Seed Platform Super Admin & Demo Organization
npm run seed:platform
npm run seed:demo

# 5. Run development server
npm run dev
```

### Verification Commands
```bash
npm run lint              # ESLint
npm run typecheck         # TypeScript strict check
npm test                  # Unit tests (Vitest)
npm run test:integration  # PostgreSQL integration tests (concurrency, idempotency, tenant isolation, webhooks, settlement)
npm run test:e2e          # Playwright E2E smoke test (requires Playwright browsers)
npm run build             # Next.js production build
```

---

## 9. Architectural Assumptions & Known Limitations

- **PostgreSQL-Only Session & Rate-Limit Store:** Redis was removed to keep serverless deployments (Vercel) zero-dependency outside PostgreSQL. Refresh tokens, revocation watermarks, and auth rate limits use indexed PostgreSQL tables (`refresh_tokens`, `user_revocations`, `rate_limits`).
- **Billing & Proration:** Mid-month check-ins, transfers, and checkouts are prorated inclusively (`daysOccupied / daysInMonth`) using exact integer-paise string arithmetic (`toPaise`). Late fees are applied on-demand via `POST /api/v1/billing/late-fees` after `dueDate` passes rather than during initial cycle generation.
- **Deposit Settlement:** Refunds are strictly capped at `collectedDeposit - unpaidDues - damageDeducted` with zero fallback to `securityDepositAgreed`.
- **Known Limitations (Phase 2 Scope):** Automated cron/email/WhatsApp reminders, sub-meter electricity billing, mess plans, QR gate passes, and rate limiting on non-auth endpoints are not yet implemented.
