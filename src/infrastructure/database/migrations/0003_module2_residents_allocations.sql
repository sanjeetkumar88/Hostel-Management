-- Migration 0003: Module 2 — Residents, Documents, Stays, and Atomic Bed Allocations (FR-03, FR-04, FR-06)
CREATE TABLE IF NOT EXISTS residents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  user_id UUID REFERENCES users(id),
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  emergency_contact_name VARCHAR(160) NOT NULL,
  emergency_contact_phone VARCHAR(20) NOT NULL,
  kyc_status VARCHAR(24) NOT NULL DEFAULT 'pending',
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_residents_prop_phone ON residents (property_id, phone);
CREATE INDEX IF NOT EXISTS idx_residents_org_prop_created ON residents (organization_id, property_id, archived_at, created_at DESC);

CREATE TABLE IF NOT EXISTS resident_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  resident_id UUID NOT NULL REFERENCES residents(id),
  doc_type VARCHAR(32) NOT NULL,
  s3_key TEXT NOT NULL,
  verification_status VARCHAR(24) NOT NULL DEFAULT 'pending',
  retention_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_resident_docs_org_res ON resident_documents (organization_id, resident_id);

CREATE TABLE IF NOT EXISTS stays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  resident_id UUID NOT NULL REFERENCES residents(id),
  status VARCHAR(24) NOT NULL DEFAULT 'reserved',
  check_in_date DATE,
  expected_exit_date DATE,
  actual_exit_date DATE,
  security_deposit_agreed NUMERIC(12, 2) NOT NULL DEFAULT '0.00',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  keys_issued BOOLEAN NOT NULL DEFAULT false,
  rules_acknowledged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stays_org_prop_status ON stays (organization_id, property_id, status);

CREATE TABLE IF NOT EXISTS bed_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  stay_id UUID NOT NULL REFERENCES stays(id),
  bed_id UUID NOT NULL REFERENCES beds(id),
  status VARCHAR(24) NOT NULL DEFAULT 'reserved',
  start_date DATE NOT NULL,
  end_date DATE,
  stay_period DATERANGE GENERATED ALWAYS AS (daterange(start_date, COALESCE(end_date, 'infinity'::date), '[)')) STORED,
  agreed_monthly_rate NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  hold_expires_at TIMESTAMPTZ,
  transfer_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT excl_bed_allocations_no_overlap
    EXCLUDE USING gist (bed_id WITH =, stay_period WITH &&)
    WHERE (status IN ('reserved', 'active'))
);
CREATE INDEX IF NOT EXISTS idx_alloc_org_stay_status ON bed_allocations (organization_id, stay_id, status);
