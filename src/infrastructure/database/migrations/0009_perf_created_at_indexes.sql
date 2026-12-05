CREATE INDEX IF NOT EXISTS idx_payments_org_prop_created
  ON payments (organization_id, property_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_alloc_org_prop_created
  ON bed_allocations (organization_id, property_id, created_at DESC);
