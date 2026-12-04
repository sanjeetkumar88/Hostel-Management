# Phase 4 — Indexing Strategy, Concurrency & Data Integrity Plan

**Status:** Proposed  
**Governing Rules:** [database-and-data-integrity.md](../../.agent/rules/database-and-data-integrity.md)

---

## 1. Query-Justified Index Registry

Every index below is justified by a specific Phase 1 query pattern, sort order, or uniqueness/integrity rule.

| Table | Index / Constraint | Columns | Justifying Query / Integrity Rule |
|---|---|---|---|
| `beds` | `idx_beds_org_prop_status` | `(organization_id, property_id, status, is_sellable)` | Occupancy Board & sellable vacancy count (`FR-02`, `FR-16`). |
| `bed_allocations` | `excl_bed_allocations_no_overlap` | `EXCLUDE USING gist (bed_id WITH =, stay_period WITH &&) WHERE (status IN ('reserved', 'active'))` | Prevents concurrent/overlapping active or reserved stays on the same bed (`FR-03`). |
| `bed_allocations` | `idx_alloc_org_stay_status` | `(organization_id, stay_id, status)` | Lookup active bed for a resident stay during billing/transfer/checkout. |
| `residents` | `idx_residents_org_prop_created` | `(organization_id, property_id, archived_at, created_at DESC)` | Paginated resident directory sorted newest-first (`FR-04`). |
| `stays` | `idx_stays_org_prop_status` | `(organization_id, property_id, status)` | Active stays for recurring billing runs & arrivals/departures KPIs (`FR-07`, `FR-16`). |
| `invoices` | `idx_invoices_org_prop_status_due` | `(organization_id, property_id, status, due_date)` | Overdue dues list & Command Center overdue summary (`FR-07`, `FR-16`). |
| `ledger_entries` | `idx_ledger_org_stay_created` | `(organization_id, stay_id, created_at DESC)` | Resident portal & accountant chronological ledger view (`FR-09`, `FR-15`). |
| `payments` | `idx_payments_org_prop_status_created` | `(organization_id, property_id, status, created_at DESC)` | Reconciliation queue & pending offline proof approvals (`FR-08`, `FR-09`). |
| `maintenance_tickets` | `idx_tickets_org_prop_status_prio` | `(organization_id, property_id, status, priority, created_at DESC)` | Maintenance staff queue & Command Center open tickets (`FR-12`, `FR-16`). |
| `audit_logs` | `idx_audit_org_created` | `(organization_id, created_at DESC)` | Cursor-paginated organization activity & audit review (`FR-14`). |

---

## 2. Transaction & Concurrency Rules
1. **Short ACID Transactions:** All multi-table state changes (allocation + bed status, invoice + ledger charge, payment + invoice allocation + ledger credit, checkout + settlement + bed release) execute inside a single PostgreSQL transaction.
2. **No External Calls Inside Transactions:** Payment gateway API calls, S3 uploads, and WhatsApp/Email dispatches happen **outside** DB transactions.
3. **Row-Level Locking (`SELECT ... FOR UPDATE`):**
   - Lock `beds` row before creating/closing `bed_allocations`.
   - Lock `payments` row when processing webhooks.
   - Lock `stays` row when computing refundable deposit balance in `deposit_settlements`.
4. **PostgreSQL RLS Defense-in-Depth:** Enable Row-Level Security on all tenant-owned tables (`USING (organization_id = current_setting('app.current_org_id', true)::uuid)`), set via `SET LOCAL` at the start of each transaction.

---

## 3. Migration, Backup & Retention Plan
- **Migrations:** Deterministic SQL files in `src/infrastructure/database/migrations/` tested from a clean DB + seed data in CI on every schema PR.
- **Backups:** Daily encrypted `pg_dump` / base backup + continuous WAL archiving to isolated off-site S3 storage (RPO ≤ 1h, RTO ≤ 4h, quarterly restore drills).
- **Retention:** Financial & audit records retained per statutory requirements; resident KYC documents purged/archived per configured post-checkout retention policy (`FR-04`, `FR-15`).
