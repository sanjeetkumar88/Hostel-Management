-- Migration 0004: FR-05 Bulk CSV Staging Tables & Opening Balance Ledger Entries
CREATE TABLE IF NOT EXISTS import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  uploaded_by UUID NOT NULL REFERENCES users(id),
  file_name VARCHAR(255) NOT NULL,
  file_hash VARCHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'dry_run',
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  error_rows INTEGER NOT NULL DEFAULT 0,
  total_opening_balance NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  committed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_import_batches_org_prop ON import_batches (organization_id, property_id, created_at DESC);

CREATE TABLE IF NOT EXISTS import_staging_rows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  batch_id UUID NOT NULL REFERENCES import_batches(id) ON DELETE CASCADE,
  row_number INTEGER NOT NULL,
  full_name VARCHAR(160),
  phone VARCHAR(20),
  email VARCHAR(255),
  bed_code VARCHAR(48),
  start_date DATE,
  monthly_rate NUMERIC(12, 2),
  opening_balance NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  emergency_contact_name VARCHAR(160),
  emergency_contact_phone VARCHAR(20),
  validation_status VARCHAR(16) NOT NULL,
  error_message TEXT,
  raw_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_staging_rows_batch ON import_staging_rows (organization_id, batch_id, row_number);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  stay_id UUID NOT NULL REFERENCES stays(id),
  account_type VARCHAR(32) NOT NULL DEFAULT 'receivable',
  entry_type VARCHAR(32) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  reference_type VARCHAR(48) NOT NULL,
  reference_id UUID NOT NULL,
  description TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ledger_org_stay_created ON ledger_entries (organization_id, stay_id, created_at DESC);
