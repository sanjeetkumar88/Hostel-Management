---
trigger: always_on
description: 01. Architecture Governance — Module boundaries, dependency rules, architecture diagrams, ADRs, and change approval
---

# HOSTEL MANAGEMENT SYSTEM — 01. ARCHITECTURE GOVERNANCE

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and [tech-stack.md](./tech-stack.md).

---

## 1. Module Boundaries & Ownership

The system is a **feature-based Modular Monolith** under `src/modules/`. Each module owns a single business domain and encapsulates its own routes/handlers, controllers, services, repositories, validators, DTOs, types, and tests:

- **Core Platform:** `auth`, `organizations`, `users`, `roles`, `subscriptions`
- **Property & Inventory:** `properties`, `rooms`, `beds`
- **Resident Lifecycle:** `residents`, `admissions`, `allocations`
- **Finance:** `billing`, `payments`, `ledger`, `settlements`, `expenses`
- **Operations & Comms:** `maintenance`, `notifications`, `reports`, `audit`

*Rule:* Only create a module when its requirements are approved in the current phase (no speculative or empty modules).

---

## 2. Dependency Rules (Strict)

1. **Acyclic Module Graph:** Module dependencies must form a Directed Acyclic Graph (DAG). Circular dependencies between modules are prohibited.
2. **Public Module Interface Only:** Cross-module calls must go through the target module's exported service/public contract (`src/modules/<name>/index.ts`). Never import another module's internal `repositories/`, `models/`, or `controllers/`.
3. **No Cross-Module Table Queries:** A module's repository may only query and mutate tables it owns. If data from another domain is needed, call that domain's service interface (or a dedicated read-only query service in `reports/`).
4. **Layering Direction:** `Route / App Page` → `Controller` → `Service` → `Repository` → `Database`. Lower layers never import higher layers.
5. **Infrastructure Isolation:** `src/infrastructure/` (DB, Redis/BullMQ, S3, Payment Gateway, Email/WhatsApp) is injected into services; domain services must not depend directly on vendor SDK internals.
6. **Shared Kernel Discipline:** `src/shared/` is strictly for cross-cutting primitives (errors, logger, response helpers, auth middleware, base types)—never domain business logic.

---

## 3. Architecture Diagrams & Documentation

Maintain up-to-date diagrams (Mermaid) in `docs/03-architecture/`:
- **System Context & Container Diagram:** Next.js App, BullMQ Worker, PostgreSQL, Redis, S3/MinIO, Payment & Messaging Providers.
- **Module Dependency Map:** Allowed call paths between modules.
- **Critical Sequence Diagrams:** Atomic bed allocation/transfer, recurring billing run, payment webhook & reconciliation, checkout & deposit settlement.

Diagrams must be updated in the same PR whenever a module boundary or external integration changes.

---

## 4. Architecture Decision Records (ADRs)

Any decision that materially affects system structure, data integrity, security, or operational cost requires an ADR in `docs/decisions/NNNN-<kebab-title>.md` **before** implementation:
- **Required Sections:** Title, Date, Status (`Proposed` | `Accepted` | `Superseded`), Context, Decision, Considered Alternatives, Consequences (positive/negative/risks).
- **Mandatory ADR Triggers:** Choice of ORM/query builder, auth/session mechanism, payment gateway adapter, PDF/report engine, multi-tenant isolation strategy (e.g., RLS vs app-scoped), and any deviation from the Modular Monolith.

---

## 5. Architectural Change Approval Process

1. **Propose:** Author drafts or updates the ADR and affected architecture/DB docs in `docs/`.
2. **Impact Review:** Evaluate impact on tenant isolation, financial integrity, concurrency, backwards compatibility (`/api/v1`), and operational complexity.
3. **Approve:** Technical lead / Senior Architect explicitly approves (`Status: Accepted`) before code is written.
4. **Enforce:** Never silently introduce new frameworks, microservices, message brokers, or cross-module shortcuts during feature implementation.
