# Phase 3 — Architecture Overview & Module Boundaries

**Status:** Proposed  
**Governing Rules:** [architecture-governance.md](../../.agent/rules/architecture-governance.md), [tech-stack.md](../../.agent/rules/tech-stack.md), [security-and-multi-tenancy.md](../../.agent/rules/security-and-multi-tenancy.md)

---

## 1. System Context & Container Diagram

```mermaid
flowchart TB
    subgraph Clients["Clients (Responsive Web 320px+ & Mobile Web)"]
        MGT["Management Web (Owner, Admin, Warden, Accountant, Maintenance)"]
        RES["Resident Portal (Resident)"]
    end

    subgraph Runtime["Docker / Production Network"]
        APP["Next.js App Router (SSR / ISR / SSG + /api/v1 Route Handlers)"]
        WORKER["BullMQ Worker Process (Imports, Billing, PDFs, Notifications)"]
        PG[("PostgreSQL 16 (ACID, btree_gist, RLS)")]
        REDIS[("Redis 7 (Sessions, Rate Limits, Queues, Cache)")]
        S3[("S3 / MinIO (Private Docs, Invoices, Receipts)")]
    end

    subgraph External["External Providers (via src/infrastructure/ Adapters)"]
        PGW["Payment Gateway (UPI / Card / Netbanking + Webhooks)"]
        MSG["Messaging Providers (WhatsApp Business API + Email)"]
    end

    MGT -->|HTTPS + HttpOnly Cookie| APP
    RES -->|HTTPS + HttpOnly Cookie| APP
    APP -->|Drizzle + pg| PG
    APP -->|Sessions, Rate Limit, Enqueue| REDIS
    APP -->|Pre-signed URLs| S3
    APP -->|Payment Orders| PGW
    PGW -->|Signed Webhooks| APP
    WORKER -->|Consume Jobs| REDIS
    WORKER -->|Read / Write| PG
    WORKER -->|Store PDFs / Read CSVs| S3
    WORKER -->|Send Alerts| MSG
```

---

## 2. Modular Monolith & Acyclic Dependency Map (DAG)

Each module in `src/modules/` owns its routes/handlers, validators, controllers, services, repositories, DTOs, types, and tests. Cross-module calls occur **only** via exported `index.ts` service interfaces—never direct table queries.

```mermaid
flowchart LR
    AUTH["auth"] --> USERS["users"]
    AUTH --> ROLES["roles"]
    ORGS["organizations"] --> SUBS["subscriptions"]
    PROPS["properties"] --> ORGS
    ROOMS["rooms"] --> PROPS
    BEDS["beds"] --> ROOMS
    RESIDENTS["residents"] --> ORGS
    ALLOC["allocations"] --> BEDS
    ALLOC --> RESIDENTS
    BILLING["billing"] --> ALLOC
    BILLING --> LEDGER["ledger"]
    PAYMENTS["payments"] --> BILLING
    PAYMENTS --> LEDGER
    SETTLE["settlements"] --> ALLOC
    SETTLE --> LEDGER
    SETTLE --> PAYMENTS
    EXPENSES["expenses"] --> PROPS
    MAINT["maintenance"] --> ROOMS
    MAINT --> RESIDENTS
    NOTIF["notifications"] --> RESIDENTS
    REPORTS["reports (read-only)"] --> BEDS
    REPORTS --> LEDGER
    REPORTS --> PAYMENTS
    REPORTS --> EXPENSES
    REPORTS --> MAINT
```

### Module Ownership Summary (Phase 1)
| Module | Owned Tables | Primary Responsibility |
|---|---|---|
| `auth` | `sessions`, `password_resets` | Login, OTP/MFA, cookie/Redis session lifecycle, revocation |
| `organizations` | `organizations` | Tenant root, accommodation mode, timezone, billing settings |
| `users` & `roles` | `users`, `staff_memberships`, `role_permissions` | Staff invites, role + property scopes, user profiles |
| `subscriptions` | `plans`, `subscriptions`, `support_grants` | Plan quotas, trial/grace-period entitlements, audited support access |
| `properties` | `properties`, `buildings`, `floors` | Property hierarchy, archiving, property-level policies |
| `rooms` & `beds` | `rooms`, `room_types`, `beds` | Physical vs. sellable capacity, bed states, base rates |
| `residents` | `residents`, `resident_documents`, `import_batches` | Onboarding, emergency contacts, private docs, CSV/Excel bulk import |
| `allocations` | `stays`, `bed_allocations` | Holds, check-in, atomic bed assignment, mid-stay transfers |
| `billing` | `invoices`, `invoice_line_items`, `billing_runs` | Recurring cycles, prorations, discounts, late fees, PDFs |
| `ledger` | `ledger_entries` | Append-only financial charges, credits, deposits, adjustments |
| `payments` | `payments`, `payment_allocations`, `webhook_events` | Online gateway orders, signed webhooks, offline proof review, receipts |
| `settlements` | `checkout_notices`, `deposit_settlements` | Notice timestamping, deductions, maker-checker refund, bed release |
| `expenses` | `expenses` | Property expenses, categories, vendor receipts |
| `maintenance` | `maintenance_tickets`, `ticket_events` | Resident complaints, assignment, SLA, immutable closure history |
| `notifications` | `notifications`, `notification_deliveries` | Announcements, scheduled dues reminders, delivery status tracking |
| `audit` | `audit_logs` | Immutable security and business audit trail |
| `reports` | *(None — read-only query service)* | Command center KPIs, cash/accrual summaries, CSV/Excel/PDF exports |

---

## 3. Standard Request Lifecycle & Layering

```text
HTTP Request
  → Request ID & Correlation Middleware
  → Rate Limiter (Redis)
  → Authentication (Cookie → Redis Session → User/Org Context)
  → Authorization (Role Permission + Property Scope + Record Ownership)
  → Zod Request Validation (params, query, body; reject unknown fields)
  → Idempotency Check (if Idempotency-Key header present)
  → Thin Controller (extract validated input + auth context)
  → Domain Service (business rules, short DB transaction, cross-module service calls)
  → Repository (tenant-scoped Drizzle/SQL queries, FOR UPDATE locks)
  → Standardized JSON Response / Centralized Error Handler
```

---

## 4. Next.js Rendering Boundaries
- **SSR (`export const dynamic = "force-dynamic"`):** All `/app/(dashboard)/*` and `/app/(portal)/*` routes. Server Components verify session and fetch initial scoped data directly via module services—never exposing unauthorized fields to `"use client"` leaf components.
- **ISR:** Public `/pricing` and `/help` routes (`revalidate = 3600`).
- **SSG:** `/`, `/terms`, `/privacy`, `/404`.
- **CSR:** Interactive forms, modals, occupancy filters, and paginated tables inside `"use client"` leaf components.
