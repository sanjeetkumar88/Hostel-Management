# Phase 2 — Technical Discovery & Stack Specification

**Status:** Proposed for Architecture & Database Design  
**Governing Rules:** [tech-stack.md](../../.agent/rules/tech-stack.md), [architecture-governance.md](../../.agent/rules/architecture-governance.md), [database-and-data-integrity.md](../../.agent/rules/database-and-data-integrity.md)

---

## 1. Runtime, Framework & Rendering Architecture
- **Platform:** Node.js 22 LTS + **Next.js (App Router)** + **TypeScript (`strict: true`)**.
- **Rendering Strategy (Per-Page):**
  - **SSR (Dynamic):** All authenticated Management Web & Resident Portal routes (`/dashboard`, `/occupancy`, `/residents`, `/finance`, `/portal/*`). Auth & tenant scope resolved server-side via `cookies()`.
  - **ISR:** Public pricing, help center, and marketing pages (`revalidate` / tag-based revalidation). Zero private tenant data.
  - **SSG:** Static landing, Terms of Service, DPDP Privacy Policy, 404/error pages.
  - **CSR (`"use client"`):** Interactive leaf components only (forms, modals, occupancy filters, tables, date pickers).
- **Internal Architecture:** Feature-based **Modular Monolith** under `src/modules/` with strict layering:
  `Route Handler / Server Action` → `Zod Validator` → `Controller` → `Service` → `Repository` → `PostgreSQL`.

---

## 2. Database & Persistence
- **Primary Database:** **PostgreSQL 16** with `btree_gist` extension enabled.
- **ORM / Query Layer:** **Drizzle ORM** + `node-postgres` (`pg`) pool (see [ADR-0001](../decisions/0001-orm-and-query-layer.md)).
  - Gives type-safe schema & queries while allowing clean raw SQL for `SELECT ... FOR UPDATE`, `EXCLUDE USING gist`, and `EXPLAIN ANALYZE` tuning.
- **Migrations:** Version-controlled SQL migrations via Drizzle Kit in `src/infrastructure/database/migrations/`, tested from empty DB in CI.
- **Monetary Representation:** `NUMERIC(12,2)` with explicit `currency CHAR(3) DEFAULT 'INR'`.

---

## 3. Authentication, Authorization & Multi-Tenancy
- **Password Hashing:** Argon2id (`@node-rs/argon2`).
- **Session Lifecycle:** Short-lived signed session/access token + rotating refresh token stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies, backed by a **Redis session store** for immediate revocation (`FR-14`) (see [ADR-0002](../decisions/0002-auth-and-session-revocation.md)).
- **Tenant Isolation:** Server-derived `organization_id` and `property_ids[]` enforced on every repository query, Redis key (`org:<id>:...`), S3 prefix (`<orgId>/...`), and BullMQ job payload, plus PostgreSQL RLS as defense-in-depth (see [ADR-0003](../decisions/0003-multi-tenant-isolation-strategy.md)).

---

## 4. Cache, Background Jobs & Rate Limiting
- **Redis 7:**
  - **BullMQ Worker (`worker` process):** Handles async bulk CSV/Excel imports (`FR-05`), recurring billing batch runs (`FR-07`), PDF invoice/receipt generation, webhook post-processing (`FR-08`), and deduplicated reminder delivery (`FR-13`).
  - **Rate Limiting:** Sliding-window rate limiter on `/api/v1/auth/*`, payment initiation, exports, and webhooks.
  - **Session Revocation & Idempotency Cache:** Fast lookup for revoked sessions and short-lived idempotency locks.

---

## 5. File Storage, Payments, Notifications & PDFs
- **Object Storage:** S3-compatible private bucket (**MinIO** in local Docker dev; AWS S3 / Cloudflare R2 in prod) accessed exclusively via short-lived pre-signed URLs.
- **Payment Gateway Adapter:** Provider-agnostic `PaymentGatewayPort` in `src/infrastructure/payment-gateway/` (Razorpay/Cashfree implementation + deterministic sandbox/mock adapter for dev/tests) (see [ADR-0004](../decisions/0004-payment-gateway-and-pdf-adapters.md)).
- **Notification Adapter:** `NotificationPort` in `src/infrastructure/notifications/` supporting In-App (DB), Email (SMTP/Resend/SES), and WhatsApp Business API (with sandbox logger in dev).
- **PDF & Spreadsheet Engine:** `pdfkit` (or `@react-pdf/renderer`) for deterministic INR invoices/receipts; `exceljs` + `csv-parse` for bulk import validation and filtered `.xlsx`/`.csv` exports.

---

## 6. Containerization, CI/CD & Observability
- **Docker Multi-Stage `Dockerfile`:** `base` → `deps` → `dev` (hot reload) / `builder` (`next build` standalone) → `runner` (non-root Alpine user).
- **Docker Compose:**
  - `docker-compose.dev.yml`: `app`, `worker`, `postgres`, `redis`, `minio` with healthchecks and named volumes.
  - `docker-compose.prod.yml`: hardened `runner` `app` & `worker`, `postgres`, `redis`, internal network isolation, `.env` injection.
- **Observability:** Structured JSON logging (`pino`) with `requestId`, `correlationId`, `organizationId`, `userId` (secrets/PII redacted); `/api/v1/health/live` & `/api/v1/health/ready` endpoints; CI quality gates (format, lint, typecheck, unit, integration, concurrency, build).
