
import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  date,
  integer,
  numeric,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const platformAdmins = pgTable(
  "platform_admins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_platform_admins_email").on(table.email)],
);

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  mode: varchar("mode", { length: 32 }).notNull().default("private_hostel"),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Kolkata"),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 20 }),
    passwordHash: text("password_hash").notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    mfaEnabled: boolean("mfa_enabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_users_org_email").on(table.organizationId, table.email)],
);

export const staffMemberships = pgTable(
  "staff_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: varchar("role", { length: 48 }).notNull(),
    propertyScopeType: varchar("property_scope_type", { length: 16 }).notNull().default("all"),
    propertyIds: uuid("property_ids").array().notNull().default([]),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_staff_org_user").on(table.organizationId, table.userId)],
);

export const properties = pgTable(
  "properties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    name: varchar("name", { length: 160 }).notNull(),
    code: varchar("code", { length: 32 }).notNull(),
    address: text("address").notNull(),
    noticePeriodDays: integer("notice_period_days").notNull().default(30),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_properties_org_code").on(table.organizationId, table.code),
    index("idx_properties_org_archived").on(table.organizationId, table.archivedAt),
  ],
);

export const buildings = pgTable(
  "buildings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    name: varchar("name", { length: 120 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_buildings_org_prop").on(table.organizationId, table.propertyId)],
);

export const floors = pgTable(
  "floors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id),
    name: varchar("name", { length: 80 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_floors_org_prop_bldg").on(table.organizationId, table.propertyId, table.buildingId)],
);

export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id),
    name: varchar("name", { length: 120 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_blocks_org_prop_bldg").on(table.organizationId, table.propertyId, table.buildingId)],
);

export const roomTypes = pgTable(
  "room_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    name: varchar("name", { length: 100 }).notNull(),
    defaultCapacity: integer("default_capacity").notNull(),
    baseMonthlyRate: numeric("base_monthly_rate", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_room_types_prop_name").on(table.propertyId, table.name)],
);

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    floorId: uuid("floor_id")
      .notNull()
      .references(() => floors.id),
    blockId: uuid("block_id").references(() => blocks.id),
    roomTypeId: uuid("room_type_id").references(() => roomTypes.id),
    roomNumber: varchar("room_number", { length: 48 }).notNull(),
    physicalCapacity: integer("physical_capacity").notNull(),
    baseMonthlyRate: numeric("base_monthly_rate", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_rooms_prop_number").on(table.propertyId, table.roomNumber),
    index("idx_rooms_org_prop_floor").on(table.organizationId, table.propertyId, table.floorId),
  ],
);

export const beds = pgTable(
  "beds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    bedCode: varchar("bed_code", { length: 48 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("vacant"),
    isSellable: boolean("is_sellable").notNull().default(true),
    monthlyRate: numeric("monthly_rate", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_beds_prop_code").on(table.propertyId, table.bedCode),
    index("idx_beds_org_prop_status").on(table.organizationId, table.propertyId, table.status, table.isSellable),
  ],
);

export const residents = pgTable(
  "residents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    userId: uuid("user_id").references(() => users.id),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 255 }),
    emergencyContactName: varchar("emergency_contact_name", { length: 160 }).notNull(),
    emergencyContactPhone: varchar("emergency_contact_phone", { length: 20 }).notNull(),
    kycStatus: varchar("kyc_status", { length: 24 }).notNull().default("pending"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_residents_prop_phone").on(table.propertyId, table.phone),
    index("idx_residents_org_prop_created").on(
      table.organizationId,
      table.propertyId,
      table.archivedAt,
      table.createdAt,
    ),
  ],
);

export const residentDocuments = pgTable(
  "resident_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    residentId: uuid("resident_id")
      .notNull()
      .references(() => residents.id),
    docType: varchar("doc_type", { length: 32 }).notNull(),
    s3Key: text("s3_key").notNull(),
    verificationStatus: varchar("verification_status", { length: 24 }).notNull().default("pending"),
    retentionUntil: timestamp("retention_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_resident_docs_org_res").on(table.organizationId, table.residentId)],
);

export const stays = pgTable(
  "stays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    residentId: uuid("resident_id")
      .notNull()
      .references(() => residents.id),
    status: varchar("status", { length: 24 }).notNull().default("reserved"),
    checkInDate: date("check_in_date"),
    expectedExitDate: date("expected_exit_date"),
    actualExitDate: date("actual_exit_date"),
    securityDepositAgreed: numeric("security_deposit_agreed", { precision: 12, scale: 2 })
      .notNull()
      .default("0.00"),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0.00"),
    discountReason: varchar("discount_reason", { length: 255 }),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    keysIssued: boolean("keys_issued").notNull().default(false),
    rulesAcknowledged: boolean("rules_acknowledged").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_stays_org_prop_status").on(table.organizationId, table.propertyId, table.status)],
);

export const bedAllocations = pgTable(
  "bed_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id),
    bedId: uuid("bed_id")
      .notNull()
      .references(() => beds.id),
    status: varchar("status", { length: 24 }).notNull().default("reserved"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    agreedMonthlyRate: numeric("agreed_monthly_rate", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    transferReason: text("transfer_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_alloc_org_stay_status").on(table.organizationId, table.stayId, table.status),
    index("idx_alloc_org_prop_created").on(table.organizationId, table.propertyId, table.createdAt),
  ],
);

export const importBatches = pgTable(
  "import_batches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileHash: varchar("file_hash", { length: 64 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("dry_run"),
    totalRows: integer("total_rows").notNull().default(0),
    validRows: integer("valid_rows").notNull().default(0),
    errorRows: integer("error_rows").notNull().default(0),
    totalOpeningBalance: numeric("total_opening_balance", { precision: 12, scale: 2 })
      .notNull()
      .default("0.00"),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    committedAt: timestamp("committed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_import_batches_org_prop").on(table.organizationId, table.propertyId, table.createdAt),
  ],
);

export const importStagingRows = pgTable(
  "import_staging_rows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => importBatches.id),
    rowNumber: integer("row_number").notNull(),
    fullName: varchar("full_name", { length: 160 }),
    phone: varchar("phone", { length: 20 }),
    email: varchar("email", { length: 255 }),
    bedCode: varchar("bed_code", { length: 48 }),
    startDate: date("start_date"),
    endDate: date("end_date"),
    stayStatus: varchar("stay_status", { length: 24 }).notNull().default("active"),
    monthlyRate: numeric("monthly_rate", { precision: 12, scale: 2 }),
    openingBalance: numeric("opening_balance", { precision: 12, scale: 2 }).notNull().default("0.00"),
    emergencyContactName: varchar("emergency_contact_name", { length: 160 }),
    emergencyContactPhone: varchar("emergency_contact_phone", { length: 20 }),
    validationStatus: varchar("validation_status", { length: 16 }).notNull(),
    errorMessage: text("error_message"),
    rawPayload: jsonb("raw_payload").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_staging_rows_batch").on(table.organizationId, table.batchId, table.rowNumber),
  ],
);

export const ledgerEntries = pgTable(
  "ledger_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id),
    accountType: varchar("account_type", { length: 32 }).notNull().default("receivable"),
    entryType: varchar("entry_type", { length: 32 }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    referenceType: varchar("reference_type", { length: 48 }).notNull(),
    referenceId: uuid("reference_id").notNull(),
    description: text("description").notNull(),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_ledger_org_stay_created").on(table.organizationId, table.stayId, table.createdAt)],
);

export const billingRuns = pgTable(
  "billing_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    billingCycle: varchar("billing_cycle", { length: 16 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("completed"),
    invoicesCreated: integer("invoices_created").notNull().default(0),
    startedBy: uuid("started_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_billing_runs_org_prop").on(table.organizationId, table.propertyId, table.createdAt),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id),
    invoiceNumber: varchar("invoice_number", { length: 64 }).notNull(),
    billingCycle: varchar("billing_cycle", { length: 16 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("issued"),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
    discountTotal: numeric("discount_total", { precision: 12, scale: 2 }).notNull().default("0.00"),
    lateFeeTotal: numeric("late_fee_total", { precision: 12, scale: 2 }).notNull().default("0.00"),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    lateFeeAppliedAt: timestamp("late_fee_applied_at", { withTimezone: true }),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    dueDate: date("due_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_invoices_org_number").on(table.organizationId, table.invoiceNumber),
    uniqueIndex("uq_invoices_stay_cycle").on(table.stayId, table.billingCycle),
    index("idx_invoices_org_prop_status_due").on(
      table.organizationId,
      table.propertyId,
      table.status,
      table.dueDate,
    ),
  ],
);

export const invoiceLineItems = pgTable("invoice_line_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => invoices.id),
  category: varchar("category", { length: 32 }).notNull(),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id),
    mode: varchar("mode", { length: 24 }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    status: varchar("status", { length: 24 }).notNull(),
    provider: varchar("provider", { length: 32 }),
    providerOrderId: varchar("provider_order_id", { length: 128 }),
    providerPaymentId: varchar("provider_payment_id", { length: 128 }),
    proofS3Key: text("proof_s3_key"),
    receiptNumber: varchar("receipt_number", { length: 64 }),
    approvedBy: uuid("approved_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_payments_provider_pid").on(table.provider, table.providerPaymentId),
    index("idx_payments_org_prop_status").on(
      table.organizationId,
      table.propertyId,
      table.status,
      table.createdAt,
    ),
    index("idx_payments_org_prop_created").on(
      table.organizationId,
      table.propertyId,
      table.createdAt,
    ),
  ],
);

export const paymentAllocations = pgTable("payment_allocations", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id),
  paymentId: uuid("payment_id")
    .notNull()
    .references(() => payments.id),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => invoices.id),
  allocatedAmount: numeric("allocated_amount", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: varchar("provider", { length: 32 }).notNull(),
    providerEventId: varchar("provider_event_id", { length: 128 }).notNull(),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_webhook_provider_event").on(table.provider, table.providerEventId)],
);

export const checkoutNotices = pgTable(
  "checkout_notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id),
    noticeDate: date("notice_date").notNull(),
    plannedExitDate: date("planned_exit_date").notNull(),
    status: varchar("status", { length: 24 }).notNull().default("submitted"),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_checkout_notice_stay").on(table.stayId)],
);

export const depositSettlements = pgTable(
  "deposit_settlements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    stayId: uuid("stay_id")
      .notNull()
      .references(() => stays.id),
    checkoutNoticeId: uuid("checkout_notice_id")
      .notNull()
      .references(() => checkoutNotices.id),
    depositHeld: numeric("deposit_held", { precision: 12, scale: 2 }).notNull(),
    duesDeducted: numeric("dues_deducted", { precision: 12, scale: 2 }).notNull().default("0.00"),
    damageDeducted: numeric("damage_deducted", { precision: 12, scale: 2 }).notNull().default("0.00"),
    refundableAmount: numeric("refundable_amount", { precision: 12, scale: 2 }).notNull(),
    refundAmount: numeric("refund_amount", { precision: 12, scale: 2 }).notNull(),
    refundMode: varchar("refund_mode", { length: 24 }).notNull(),
    refundStatus: varchar("refund_status", { length: 24 }).notNull().default("completed"),
    approvedBy: uuid("approved_by").notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_deposit_settlement_stay").on(table.stayId)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    category: varchar("category", { length: 64 }).notNull(),
    vendorName: varchar("vendor_name", { length: 160 }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),
    expenseDate: date("expense_date").notNull(),
    receiptS3Key: text("receipt_s3_key"),
    notes: text("notes"),
    recordedBy: uuid("recorded_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_expenses_org_prop_date").on(table.organizationId, table.propertyId, table.expenseDate),
  ],
);

export const maintenanceTickets = pgTable(
  "maintenance_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    roomId: uuid("room_id").references(() => rooms.id),
    residentId: uuid("resident_id").references(() => residents.id),
    category: varchar("category", { length: 64 }).notNull(),
    description: text("description").notNull(),
    photoS3Key: text("photo_s3_key"),
    priority: varchar("priority", { length: 24 }).notNull().default("medium"),
    status: varchar("status", { length: 24 }).notNull().default("open"),
    assignedTo: uuid("assigned_to").references(() => users.id),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_tickets_org_prop_status_prio").on(
      table.organizationId,
      table.propertyId,
      table.status,
      table.priority,
      table.createdAt,
    ),
  ],
);

export const ticketEvents = pgTable("ticket_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => maintenanceTickets.id),
  actorId: uuid("actor_id").notNull(),
  eventType: varchar("event_type", { length: 48 }).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id").references(() => properties.id),
    title: varchar("title", { length: 160 }).notNull(),
    message: text("message").notNull(),
    targetRole: varchar("target_role", { length: 48 }),
    channel: varchar("channel", { length: 24 }).notNull().default("in_app"),
    dedupKey: varchar("dedup_key", { length: 160 }).notNull(),
    status: varchar("status", { length: 24 }).notNull().default("sent"),
    errorMessage: text("error_message"),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_notifications_dedup").on(table.dedupKey),
    index("idx_notifications_org_created").on(table.organizationId, table.createdAt),
  ],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    planCode: varchar("plan_code", { length: 32 }).notNull().default("free"),
    bedLimit: integer("bed_limit").notNull().default(10),
    propertyLimit: integer("property_limit").notNull().default(1),
    status: varchar("status", { length: 24 }).notNull().default("trialing"),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    graceEndsAt: timestamp("grace_ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("uq_subscriptions_org").on(table.organizationId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id"),
    actorId: uuid("actor_id").notNull(),
    actorRole: varchar("actor_role", { length: 48 }).notNull(),
    action: varchar("action", { length: 96 }).notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    reason: text("reason"),
    beforeSummary: jsonb("before_summary"),
    afterSummary: jsonb("after_summary"),
    requestId: varchar("request_id", { length: 64 }),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_audit_org_created").on(table.organizationId, table.createdAt)],
);

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    userId: uuid("user_id").notNull(),
    endpoint: varchar("endpoint", { length: 160 }).notNull(),
    idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(),
    requestHash: varchar("request_hash", { length: 64 }).notNull(),
    statusCode: integer("status_code").notNull(),
    responseBody: jsonb("response_body").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_idempotency_scope").on(
      table.organizationId,
      table.userId,
      table.endpoint,
      table.idempotencyKey,
    ),
  ],
);

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    jti: uuid("jti").primaryKey(),
    organizationId: varchar("organization_id", { length: 64 }).notNull(),
    userId: uuid("user_id").notNull(),
    familyId: uuid("family_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_refresh_tokens_org_user").on(table.organizationId, table.userId),
    index("idx_refresh_tokens_family").on(table.familyId),
  ],
);

export const userRevocations = pgTable("user_revocations", {
  userId: uuid("user_id").primaryKey(),
  organizationId: varchar("organization_id", { length: 64 }).notNull(),
  revokedBefore: integer("revoked_before").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 255 }).primaryKey(),
  attempts: integer("attempts").notNull().default(1),
  windowResetAt: timestamp("window_reset_at", { withTimezone: true }).notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const invoiceSequences = pgTable(
  "invoice_sequences",
  {
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),
    fiscalYear: integer("fiscal_year").notNull(),
    lastSeq: integer("last_seq").notNull().default(0),
  },
  (table) => [
    uniqueIndex("pk_invoice_sequences").on(table.organizationId, table.fiscalYear),
  ],
);
