-- Migration 0006: Module 4 — Maintenance, Notifications, Subscriptions (FR-12, FR-13, FR-17)
CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  room_id UUID REFERENCES rooms(id),
  resident_id UUID REFERENCES residents(id),
  category VARCHAR(64) NOT NULL,
  description TEXT NOT NULL,
  photo_s3_key TEXT,
  priority VARCHAR(24) NOT NULL DEFAULT 'medium',
  status VARCHAR(24) NOT NULL DEFAULT 'open',
  assigned_to UUID REFERENCES users(id),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tickets_org_prop_status_prio
  ON maintenance_tickets (organization_id, property_id, status, priority, created_at DESC);

CREATE TABLE IF NOT EXISTS ticket_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  ticket_id UUID NOT NULL REFERENCES maintenance_tickets(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL,
  event_type VARCHAR(48) NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID REFERENCES properties(id),
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  target_role VARCHAR(48),
  channel VARCHAR(24) NOT NULL DEFAULT 'in_app',
  dedup_key VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'sent',
  error_message TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_dedup ON notifications (dedup_key);
CREATE INDEX IF NOT EXISTS idx_notifications_org_created ON notifications (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  plan_code VARCHAR(32) NOT NULL DEFAULT 'free',
  bed_limit INTEGER NOT NULL DEFAULT 10,
  property_limit INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'trialing',
  trial_ends_at TIMESTAMPTZ,
  grace_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_subscriptions_org ON subscriptions (organization_id);
