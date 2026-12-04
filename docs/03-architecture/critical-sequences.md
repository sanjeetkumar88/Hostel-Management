# Phase 3 — Critical Sequence Diagrams

**Status:** Proposed  
**Governing Rules:** [api-and-integration-standards.md](../../.agent/rules/api-and-integration-standards.md), [database-and-data-integrity.md](../../.agent/rules/database-and-data-integrity.md)

---

## 1. Atomic Bed Allocation & Transfer (`FR-03`)

Prevents double allocation under concurrent requests using `SELECT ... FOR UPDATE` and PostgreSQL `EXCLUDE USING gist`.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Hostel Admin / Warden
    participant API as POST /api/v1/allocations
    participant Svc as AllocationService
    participant DB as PostgreSQL (Transaction)
    participant Audit as AuditService

    Admin->>API: Assign / Transfer Bed (Idempotency-Key)
    API->>Svc: allocateOrTransfer(orgId, propertyId, stayId, targetBedId, effectiveDate)
    Svc->>DB: BEGIN TRANSACTION
    Svc->>DB: SELECT * FROM beds WHERE id = targetBedId AND organization_id = orgId FOR UPDATE
    alt Bed is maintenance / blocked / not in property
        DB-->>Svc: Invalid bed state
        Svc->>DB: ROLLBACK
        Svc-->>API: 409 Conflict (BED_NOT_AVAILABLE)
    else Bed is sellable
        opt Is Transfer (has active allocation)
            Svc->>DB: UPDATE bed_allocations SET status='closed', end_date=effectiveDate WHERE id=oldId
            Svc->>DB: UPDATE beds SET status='cleaning' WHERE id=oldBedId
        end
        Svc->>DB: INSERT INTO bed_allocations (..., status='active', stay_period)
        Note right of DB: GiST EXCLUDE constraint rejects overlapping active/reserved periods
        Svc->>DB: UPDATE beds SET status='occupied' WHERE id=targetBedId
        Svc->>Audit: INSERT INTO audit_logs (...)
        Svc->>DB: COMMIT
        Svc-->>API: 201 Created (Allocation + Updated Stay)
    end
```

---

## 2. Recurring Billing Run (`FR-07`)

Idempotent background batch run ensuring reruns never create duplicate invoices.

```mermaid
sequenceDiagram
    autonumber
    participant Cron as Scheduler / Admin Trigger
    participant Queue as Redis / BullMQ
    participant Worker as BillingWorker
    participant DB as PostgreSQL (Transaction)
    participant S3 as S3 / MinIO

    Cron->>Queue: Enqueue BillingRunJob (orgId, propertyId, billingCycle)
    Queue->>Worker: Process BillingRunJob
    Worker->>DB: Fetch active stays for (orgId, propertyId)
    loop Each active stay
        Worker->>DB: BEGIN TRANSACTION
        Worker->>DB: INSERT INTO invoices (..., idempotency_key) ON CONFLICT DO NOTHING
        alt New invoice inserted
            Worker->>DB: INSERT INTO invoice_line_items (rent, proration, discounts, late_fee)
            Worker->>DB: INSERT INTO ledger_entries (type='charge', amount, invoice_id)
            Worker->>DB: COMMIT
            Worker->>S3: Render PDF via pdfkit & upload to <orgId>/invoices/<id>.pdf
        else Already billed for cycle
            Worker->>DB: ROLLBACK / Skip safely
        end
    end
    Worker->>DB: Update billing_runs status = 'completed'
```

---

## 3. Payment Webhook Verification & Reconciliation (`FR-08`, `FR-09`)

Never trusts client screenshots; verifies raw-body HMAC signature first and deduplicates persistently.

```mermaid
sequenceDiagram
    autonumber
    participant PGW as Payment Gateway
    participant Hook as POST /api/v1/webhooks/payments/:provider
    participant DB as PostgreSQL
    participant Queue as BullMQ (Receipt & Notify)

    PGW->>Hook: Webhook Event (Raw Body + Signature Header)
    Hook->>Hook: Verify HMAC Signature + Timestamp Window
    alt Invalid Signature
        Hook-->>PGW: 401 Unauthorized (log security event)
    else Valid Signature
        Hook->>DB: BEGIN TRANSACTION
        Hook->>DB: INSERT INTO webhook_events (provider, provider_event_id, payload) ON CONFLICT DO NOTHING
        alt Already Processed
            Hook->>DB: COMMIT
            Hook-->>PGW: 200 OK (idempotent no-op)
        else New Event
            Hook->>DB: SELECT * FROM payments WHERE provider_order_id = ... FOR UPDATE
            Hook->>DB: UPDATE payments SET status='captured', provider_payment_id=...
            Hook->>DB: INSERT INTO ledger_entries (type='payment', amount, payment_id)
            Hook->>DB: Allocate payment to open invoices (payment_allocations)
            Hook->>DB: COMMIT
            Hook->>Queue: Enqueue ReceiptPdfJob + NotificationJob
            Hook-->>PGW: 200 OK
        end
    end
```

---

## 4. Checkout & Deposit Settlement (`FR-10`)

Guarantees refund never exceeds refundable balance, prevents duplicate refunds, and releases the bed only on physical exit.

```mermaid
sequenceDiagram
    autonumber
    actor Staff as Admin / Accountant
    participant API as POST /api/v1/checkouts/:id/settle
    participant Svc as SettlementService
    participant DB as PostgreSQL (Transaction)

    Staff->>API: Confirm Physical Exit & Settle Deposit (Idempotency-Key)
    API->>Svc: settleCheckout(orgId, checkoutId, deductions[], refundMode)
    Svc->>DB: BEGIN TRANSACTION
    Svc->>DB: SELECT * FROM stays WHERE id=stayId FOR UPDATE
    Svc->>DB: Calculate deposit_held - unpaid_charges - approved_deductions = refundable_balance
    alt refundAmount > refundable_balance or already settled
        Svc->>DB: ROLLBACK
        Svc-->>API: 422 / 409 Conflict
    else Valid Settlement
        Svc->>DB: INSERT INTO deposit_settlements (...)
        Svc->>DB: INSERT INTO ledger_entries (deductions + refund)
        Svc->>DB: UPDATE bed_allocations SET status='closed', end_date=exitDate
        Svc->>DB: UPDATE beds SET status='cleaning' (physical exit releases bed)
        Svc->>DB: UPDATE stays SET status='checked_out'
        Svc->>DB: COMMIT
        Svc-->>API: 200 OK (Settlement Summary)
    end
```
