# Phase 4 — Database Design, ER Diagram & Table Ownership

**Status:** Proposed  
**Database:** PostgreSQL 16 (`uuid-ossp` / `pgcrypto`, `btree_gist`)  
**Governing Rules:** [database-and-data-integrity.md](../../.agent/rules/database-and-data-integrity.md)

---

## 1. Entity-Relationship Diagram (Phase 1)

```mermaid
erDiagram
    organizations ||--o{ properties : owns
    organizations ||--o{ users : has
    organizations ||--o{ subscriptions : subscribes
    properties ||--o{ buildings : contains
    buildings ||--o{ floors : contains
    floors ||--o{ rooms : contains
    rooms ||--o{ beds : contains
    organizations ||--o{ residents : registers
    residents ||--o{ resident_documents : uploads
    residents ||--o{ stays : has
    stays ||--o{ bed_allocations : books
    beds ||--o{ bed_allocations : assigned_to
    stays ||--o{ invoices : billed
    invoices ||--o{ invoice_line_items : contains
    stays ||--o{ ledger_entries : records
    stays ||--o{ payments : pays
    payments ||--o{ payment_allocations : settles
    invoices ||--o{ payment_allocations : settled_by
    stays ||--o| checkout_notices : initiates
    checkout_notices ||--o| deposit_settlements : finalizes
    properties ||--o{ expenses : incurs
    properties ||--o{ maintenance_tickets : tracks
    organizations ||--o{ audit_logs : audits
```

---

## 2. Core Table Specifications & Module Ownership

Every tenant-owned table includes `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `organization_id UUID NOT NULL REFERENCES organizations(id)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`. All monetary columns use `NUMERIC(12,2)` with `currency CHAR(3) NOT NULL DEFAULT 'INR'`.

### A. Core Platform (`organizations`, `users`, `roles`, `subscriptions`)
- `organizations`: `id`, `name`, `mode` (`pg` | `private_hostel` | `college` | `school` | `enterprise`), `timezone` (`Asia/Kolkata`), `status` (`active` | `grace_period` | `suspended`), `archived_at`.
- `users`: `id`, `organization_id`, `email`, `phone`, `password_hash` (Argon2id), `full_name`, `status` (`invited` | `active` | `revoked`), `mfa_enabled`.
- `staff_memberships`: `id`, `organization_id`, `user_id`, `role` (`owner` | `hostel_admin` | `warden` | `accountant` | `maintenance` | `resident`), `property_scope_type` (`all` | `selected`), `property_ids UUID[]`, `revoked_at`.
- `subscriptions`: `id`, `organization_id`, `plan_code` (`free` | `starter` | `professional` | `business`), `bed_limit`, `property_limit`, `status`, `trial_ends_at`, `grace_ends_at`.

### B. Property & Inventory (`properties`, `rooms`, `beds`)
- `properties`: `id`, `organization_id`, `name`, `code`, `address`, `notice_period_days`, `archived_at`. (`UNIQUE (organization_id, code)`).
- `buildings` & `floors`: `id`, `organization_id`, `property_id`, `name`, `sort_order`.
- `rooms`: `id`, `organization_id`, `property_id`, `floor_id`, `room_number`, `room_type`, `physical_capacity INT`, `base_monthly_rate NUMERIC(12,2)`. (`UNIQUE (property_id, room_number)`).
- `beds`: `id`, `organization_id`, `property_id`, `room_id`, `bed_code`, `status` (`vacant` | `occupied` | `reserved` | `cleaning` | `maintenance`), `is_sellable BOOLEAN`, `monthly_rate NUMERIC(12,2)`. (`UNIQUE (property_id, bed_code)`).

### C. Resident Lifecycle (`residents`, `allocations`)
- `residents`: `id`, `organization_id`, `property_id`, `user_id` (nullable until portal invite accepted), `full_name`, `phone`, `email`, `emergency_contact_name`, `emergency_contact_phone`, `kyc_status`, `archived_at`.
- `resident_documents`: `id`, `organization_id`, `resident_id`, `doc_type`, `s3_key` (`<orgId>/residents/<residentId>/...`), `verification_status`, `retention_until`.
- `import_batches`: `id`, `organization_id`, `property_id`, `uploaded_by`, `file_hash`, `status` (`dry_run` | `committed` | `failed`), `total_rows`, `valid_rows`, `error_rows`, `idempotency_key`.
- `stays`: `id`, `organization_id`, `property_id`, `resident_id`, `status` (`reserved` | `checked_in` | `notice_given` | `checked_out` | `cancelled`), `check_in_date`, `expected_exit_date`, `actual_exit_date`, `security_deposit_agreed NUMERIC(12,2)`.
- `bed_allocations`: `id`, `organization_id`, `property_id`, `stay_id`, `bed_id`, `status` (`reserved` | `active` | `closed` | `cancelled`), `stay_period DATERANGE NOT NULL`, `agreed_monthly_rate NUMERIC(12,2)`, `hold_expires_at TIMESTAMPTZ`, `transfer_reason`.
  - **Concurrency Constraint:** `EXCLUDE USING gist (bed_id WITH =, stay_period WITH &&) WHERE (status IN ('reserved', 'active'))`.

### D. Finance (`billing`, `ledger`, `payments`, `settlements`, `expenses`)
- `invoices`: `id`, `organization_id`, `property_id`, `stay_id`, `invoice_number`, `billing_cycle` (`YYYY-MM`), `status` (`draft` | `issued` | `partially_paid` | `paid` | `voided`), `subtotal NUMERIC(12,2)`, `discount_total NUMERIC(12,2)`, `late_fee_total NUMERIC(12,2)`, `total_amount NUMERIC(12,2)`, `due_date`, `pdf_s3_key`, `idempotency_key`. (`UNIQUE (organization_id, invoice_number)`, `UNIQUE (stay_id, billing_cycle)`).
- `invoice_line_items`: `id`, `organization_id`, `invoice_id`, `category` (`rent` | `proration` | `discount` | `late_fee` | `opening_balance`), `description`, `amount NUMERIC(12,2)`.
- `ledger_entries` *(Append-Only)*: `id`, `organization_id`, `property_id`, `stay_id`, `account_type` (`receivable` | `deposit_liability`), `entry_type` (`charge` | `payment` | `adjustment` | `deposit_received` | `deduction` | `refund`), `amount NUMERIC(12,2)`, `reference_type`, `reference_id`, `description`, `created_by`.
- `payments`: `id`, `organization_id`, `property_id`, `stay_id`, `mode` (`upi_online` | `card_online` | `netbanking` | `cash` | `bank_transfer` | `upi_offline`), `amount NUMERIC(12,2)`, `status` (`pending` | `captured` | `failed` | `reversed` | `pending_approval`), `provider`, `provider_order_id`, `provider_payment_id`, `proof_s3_key`, `receipt_number`, `receipt_s3_key`. (`UNIQUE (provider, provider_payment_id)`).
- `payment_allocations`: `id`, `organization_id`, `payment_id`, `invoice_id`, `allocated_amount NUMERIC(12,2)`.
- `webhook_events`: `id`, `provider`, `provider_event_id`, `event_type`, `payload JSONB`, `processed_at`. (`UNIQUE (provider, provider_event_id)`).
- `checkout_notices` & `deposit_settlements`: `id`, `organization_id`, `stay_id`, `notice_date`, `planned_exit_date`, `deposit_held NUMERIC(12,2)`, `dues_deducted NUMERIC(12,2)`, `damage_deducted NUMERIC(12,2)`, `refundable_amount NUMERIC(12,2)`, `refund_status`, `approved_by`.
- `expenses`: `id`, `organization_id`, `property_id`, `category`, `vendor_name`, `amount NUMERIC(12,2)`, `expense_date`, `receipt_s3_key`, `recorded_by`.

### E. Operations, Comms & Audit (`maintenance`, `notifications`, `audit`)
- `maintenance_tickets` & `ticket_events`: `id`, `organization_id`, `property_id`, `room_id`, `resident_id`, `category`, `priority` (`low` | `medium` | `high` | `emergency`), `status` (`open` | `assigned` | `in_progress` | `resolved` | `closed` | `reopened`), `assigned_to`.
- `notifications` & `notification_deliveries`: `id`, `organization_id`, `property_id`, `channel` (`in_app` | `email` | `whatsapp`), `recipient_user_id`, `dedup_key`, `status` (`queued` | `sent` | `failed`), `error_message`. (`UNIQUE (dedup_key)`).
- `audit_logs` *(Append-Only)*: `id`, `organization_id`, `property_id`, `actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `reason`, `before_summary JSONB`, `after_summary JSONB`, `request_id`, `ip_address`, `created_at`.
- `idempotency_keys`: `id`, `organization_id`, `user_id`, `endpoint`, `idempotency_key`, `request_hash`, `status_code`, `response_body JSONB`, `expires_at`. (`UNIQUE (organization_id, user_id, endpoint, idempotency_key)`).
