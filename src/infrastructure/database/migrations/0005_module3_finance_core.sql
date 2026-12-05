-- Migration 0005: Module 3 — Billing, Payments, Webhooks, Checkout Settlements & Expenses (FR-07..FR-11)
CREATE TABLE IF NOT EXISTS billing_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  billing_cycle VARCHAR(16) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'completed',
  invoices_created INTEGER NOT NULL DEFAULT 0,
  started_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_billing_runs_org_prop ON billing_runs (organization_id, property_id, created_at DESC);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  stay_id UUID NOT NULL REFERENCES stays(id),
  invoice_number VARCHAR(64) NOT NULL,
  billing_cycle VARCHAR(16) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'issued',
  subtotal NUMERIC(12, 2) NOT NULL,
  discount_total NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  late_fee_total NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  total_amount NUMERIC(12, 2) NOT NULL,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  due_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_org_number ON invoices (organization_id, invoice_number);
CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_stay_cycle ON invoices (stay_id, billing_cycle);
CREATE INDEX IF NOT EXISTS idx_invoices_org_prop_status_due ON invoices (organization_id, property_id, status, due_date);

CREATE TABLE IF NOT EXISTS invoice_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  category VARCHAR(32) NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  stay_id UUID NOT NULL REFERENCES stays(id),
  mode VARCHAR(24) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status VARCHAR(24) NOT NULL,
  provider VARCHAR(32),
  provider_order_id VARCHAR(128),
  provider_payment_id VARCHAR(128),
  proof_s3_key TEXT,
  receipt_number VARCHAR(64),
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_provider_pid ON payments (provider, provider_payment_id);
CREATE INDEX IF NOT EXISTS idx_payments_org_prop_status ON payments (organization_id, property_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  payment_id UUID NOT NULL REFERENCES payments(id),
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  allocated_amount NUMERIC(12, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(32) NOT NULL,
  provider_event_id VARCHAR(128) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_webhook_provider_event ON webhook_events (provider, provider_event_id);

CREATE TABLE IF NOT EXISTS checkout_notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  stay_id UUID NOT NULL REFERENCES stays(id),
  notice_date DATE NOT NULL,
  planned_exit_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'submitted',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_checkout_notice_stay ON checkout_notices (stay_id);

CREATE TABLE IF NOT EXISTS deposit_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  stay_id UUID NOT NULL REFERENCES stays(id),
  checkout_notice_id UUID NOT NULL REFERENCES checkout_notices(id),
  deposit_held NUMERIC(12, 2) NOT NULL,
  dues_deducted NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  damage_deducted NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  refundable_amount NUMERIC(12, 2) NOT NULL,
  refund_amount NUMERIC(12, 2) NOT NULL,
  refund_mode VARCHAR(24) NOT NULL,
  refund_status VARCHAR(24) NOT NULL DEFAULT 'completed',
  approved_by UUID NOT NULL,
  settled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_deposit_settlement_stay ON deposit_settlements (stay_id);

CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  category VARCHAR(64) NOT NULL,
  vendor_name VARCHAR(160) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  expense_date DATE NOT NULL,
  receipt_s3_key TEXT,
  notes TEXT,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expenses_org_prop_date ON expenses (organization_id, property_id, expense_date DESC);
