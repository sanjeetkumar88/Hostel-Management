---
trigger: always_on
description: 02. Database & Data Integrity — Entity ownership, migrations, transactions, indexing, locking, backups, retention, and recovery
---

# HOSTEL MANAGEMENT SYSTEM — 02. DATABASE & DATA INTEGRITY

This rulebook supplements [hostel-engineering-rulebook.md](./hostel-engineering-rulebook.md) and [tech-stack.md](./tech-stack.md) for PostgreSQL data engineering.

---

## 1. Entity Ownership & Schema Discipline

- **Single Module Owner:** Every PostgreSQL table belongs to exactly one module (e.g., `beds` → `beds`, `ledger_entries` → `ledger`, `invoices` → `billing`).
- **Tenant & Audit Columns:** Every tenant-owned table must include `id` (UUID), `organization_id` (FK, `NOT NULL`), `created_at`, `updated_at` (and `property_id` where property-scoped).
- **Monetary Precision:** All currency amounts use `NUMERIC(12,2)` with an explicit `currency` column (default `'INR'`). Floating-point types (`FLOAT`, `REAL`, `DOUBLE`) are strictly forbidden for money.
- **Immutable Financial History:** Invoices, payments, ledger entries, and settlements are append-only. Corrections use reversal/adjustment entries—never `UPDATE` or `DELETE` posted financial amounts.
- **Soft-Archive vs Delete:** Active operational entities (`organizations`, `properties`, `residents`, `stays`) are archived (`archived_at` / `status`), preserving historical financial and stay integrity.

---

## 2. Migrations & Schema Evolution

- **Version-Controlled Only:** All schema changes go through deterministic, forward-only (with documented rollback) migrations in `src/infrastructure/database/migrations/`. Never alter production schemas manually.
- **Zero-Downtime / Lock Safety:** Avoid long-running `ACCESS EXCLUSIVE` locks on large tables (use `CREATE INDEX CONCURRENTLY` where supported, add nullable columns before backfilling and adding `NOT NULL`).
- **Clean-Room Verification:** CI must test migrations from an empty database and against seed data on every PR affecting the schema.
- **No Destructive Changes Without Approval:** Dropping columns/tables or truncating data requires explicit sign-off and a pre-migration backup snapshot.

---

## 3. Transaction Boundaries & Concurrency Locking

- **Short ACID Transactions:** Wrap multi-step state mutations in a single DB transaction (`BEGIN ... COMMIT`):
  - Bed reservation/allocation/transfer (close old + open new + update bed state).
  - Invoice issuance + ledger charge posting.
  - Payment confirmation + invoice allocation + ledger credit posting.
  - Checkout completion + deposit settlement + bed status transition.
- **No Network Calls Inside Transactions:** Never hold a DB transaction or row lock while calling payment gateways, S3, or notification APIs.
- **Pessimistic Locking & Exclusion Constraints:**
  - Bed allocations must lock the target bed row (`SELECT ... FOR UPDATE`) **and** enforce a PostgreSQL `EXCLUDE USING gist` constraint on `(bed_id WITH =, stay_period WITH &&) WHERE (status IN ('reserved', 'active'))` so overlapping stays are impossible even under concurrent requests.
  - Refund/settlement execution must lock the stay/deposit ledger rows to prevent double refunds.

---

## 4. Indexing Strategy

- **Query-Driven Only:** Never add indexes speculatively. Every index must cite the exact query pattern, join, or uniqueness constraint in `docs/04-database-design/`.
- **Multi-Tenant Prefix:** Composite indexes on tenant tables must lead with `organization_id` (and `property_id` when filtered) followed by equality predicates, then range/sort columns (e.g., `(organization_id, property_id, status, created_at DESC)`).
- **Scoped Uniqueness:** Enforce uniqueness within the business boundary (e.g., `UNIQUE (property_id, room_number)`, `UNIQUE (organization_id, invoice_number)`, `UNIQUE (provider, provider_event_id)`).
- **Plan Verification:** Run `EXPLAIN (ANALYZE, BUFFERS)` on staging/test datasets for core queries (occupancy board, overdue dues, ledger history) to catch sequential scans and N+1 queries.

---

## 5. Backups, Data Retention & Recovery

- **Automated Backups:** Encrypted daily full backups + continuous WAL archiving stored in isolated off-site object storage.
- **RPO & RTO Targets:** Provisional **RPO ≤ 1 hour**, **RTO ≤ 4 hours** (validated via quarterly restore drills into an isolated staging environment).
- **Data Retention & DPDP Compliance:**
  - Financial, tax, and audit records: retained per statutory/accounting requirements.
  - Resident KYC/identity documents & post-checkout access: enforce configurable retention schedules, automated expiry/purging jobs, and documented organization data export (`FR-17`) on account closure.
