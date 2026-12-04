---
trigger: always_on
description: Approved Technology Stack, Next.js Rendering Strategy, PostgreSQL, Redis, and Docker/Compose Standards
---

# HOSTEL MANAGEMENT SYSTEM — APPROVED TECH STACK & INFRASTRUCTURE RULES

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and defines the mandatory technology stack, rendering architecture, and containerization standards for the project.

---

## 1. Core Application Stack

- **Framework:** **Next.js (App Router)** with **TypeScript (`strict: true`)**.
- **Architecture:** **Feature-based Modular Monolith** (backend domain modules under `src/modules/`, following `Route Handler / Controller → Service → Repository → Database`).
- **Styling & UI:** Responsive-first design system (Tailwind CSS), accessible components (WCAG 2.2 AA target, tested at `320px` mobile and desktop widths).
- **Validation:** Schema-first validation (e.g., Zod) at every API, Server Action, and environment boundary.
- **Primary Database:** **PostgreSQL** (ACID transactions, row-level locking, `btree_gist` exclusion constraints for bed stays, `NUMERIC(12,2)` for INR monetary values, version-controlled migrations).
- **Cache & Background Jobs:** **Redis** (with BullMQ for async jobs: bulk CSV/Excel imports, recurring invoice generation, PDF rendering, and deduplicated notifications; tenant-scoped cache keys; rate limiting; session/token revocation).
- **File Storage:** Private S3-compatible object storage (pre-signed short-lived URLs for resident documents, agreements, invoices, and receipts; MinIO or equivalent in local dev).

---

## 2. Next.js Rendering Strategy (Per-Page, Purpose-Driven)

Do **not** default the entire application to Client-Side Rendering (CSR). Choose the rendering strategy per route based on data freshness, SEO/publicity, and tenant-isolation requirements:

| Rendering Mode | When to Use | Examples in Hostel Management | Rules & Guardrails |
|---|---|---|---|
| **SSR (Dynamic Server Rendering)** | Authenticated, tenant-scoped, role-scoped, or real-time operational pages | Management Command Center, Occupancy Board, Resident Portal, Ledger/Invoices, Payments, Tickets, Staff/Settings | Enforce auth & org/property scope on the server (`cookies()` / session); never cache private tenant data in shared static/ISR caches. |
| **ISR (Incremental Static Regeneration)** | Public or semi-dynamic pages that change infrequently | Public marketing/pricing pages, help center, public property listing pages (Phase 2) | Use explicit `revalidate` intervals or on-demand `revalidateTag`/`revalidatePath`; **never** include private resident or tenant-internal data. |
| **SSG (Static Site Generation)** | Purely static pages with zero per-request data | Landing page, Terms of Service, DPDP Privacy Notice, static documentation, 404/error pages | Zero runtime DB dependency; built at compile time. |
| **CSR (Client Components)** | Interactive UI leaf controls only | Forms, modals, occupancy filters, interactive tables, date pickers, toast/optimistic state | Keep `"use client"` boundaries as small and deep in the component tree as possible; fetch initial data in Server Components and pass down serialized props. |

---

## 3. Docker & Containerization Standards

### 3.1 Multi-Stage `Dockerfile`
Every application image must use a **multi-stage Docker build**:
1. **`base`:** Pinned Node.js LTS Alpine/slim image.
2. **`deps`:** Install dependencies cleanly (`npm ci` / `pnpm install --frozen-lockfile`) with layer caching.
3. **`dev`:** Development target with hot-reload support for local Compose.
4. **`builder`:** Run type-check/build (`next build` with `output: "standalone"`).
5. **`runner` (Production):** Minimal runtime image copying only `.next/standalone`, `.next/static`, `public/`, and migration/worker artifacts. Must run as a **non-root user**, expose healthcheck support, and contain no dev dependencies or build secrets.

### 3.2 Docker Compose (Dev & Prod Parity)
Maintain separate, clean Compose configurations for **development** and **production**:
- **Development (`docker-compose.yml` / `docker-compose.dev.yml`):**
  - Services: `app` (hot-reload), `worker` (if separated for BullMQ), `postgres`, `redis` (and `minio` for local S3-compatible storage if needed).
  - Bind mounts for source code, named volumes for `postgres_data` and `redis_data`, healthchecks with `depends_on: condition: service_healthy`.
- **Production (`docker-compose.prod.yml`):**
  - Uses the multi-stage `runner` target image.
  - Services: `app`, `worker`, `postgres`, `redis` (or managed equivalents), with restart policies (`unless-stopped`), resource limits, healthchecks, internal Docker network isolation (DB/Redis not exposed publicly), and environment variables injected via `.env` / secret manager (never baked into images).
