-- Migration 0002: FR-01 Blocks + FR-02 Room Types, Rooms, and Bed Inventory
CREATE TABLE IF NOT EXISTS blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  building_id UUID NOT NULL REFERENCES buildings(id),
  name VARCHAR(120) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_blocks_org_prop_bldg ON blocks (organization_id, property_id, building_id);

CREATE TABLE IF NOT EXISTS room_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  name VARCHAR(100) NOT NULL,
  default_capacity INTEGER NOT NULL,
  base_monthly_rate NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  amenities JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_room_types_prop_name ON room_types (property_id, name);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  floor_id UUID NOT NULL REFERENCES floors(id),
  block_id UUID REFERENCES blocks(id),
  room_type_id UUID REFERENCES room_types(id),
  room_number VARCHAR(48) NOT NULL,
  physical_capacity INTEGER NOT NULL,
  base_monthly_rate NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_rooms_prop_number ON rooms (property_id, room_number);
CREATE INDEX IF NOT EXISTS idx_rooms_org_prop_floor ON rooms (organization_id, property_id, floor_id);

CREATE TABLE IF NOT EXISTS beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  room_id UUID NOT NULL REFERENCES rooms(id),
  bed_code VARCHAR(48) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'vacant',
  is_sellable BOOLEAN NOT NULL DEFAULT true,
  monthly_rate NUMERIC(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_beds_prop_code ON beds (property_id, bed_code);
CREATE INDEX IF NOT EXISTS idx_beds_org_prop_status ON beds (organization_id, property_id, status, is_sellable);
