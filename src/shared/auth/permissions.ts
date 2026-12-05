export type Role =
  | "platform_super_admin"
  | "owner"
  | "hostel_admin"
  | "warden"
  | "accountant"
  | "maintenance"
  | "resident";

export type Permission =
  | "org:read"
  | "org:write"
  | "properties:read"
  | "properties:write"
  | "rooms:read"
  | "rooms:write"
  | "beds:read"
  | "beds:write"
  | "residents:read"
  | "residents:write"
  | "allocations:write"
  | "billing:read"
  | "billing:write"
  | "payments:read"
  | "payments:record"
  | "payments:reconcile"
  | "ledger:read"
  | "settlements:write"
  | "expenses:read"
  | "expenses:write"
  | "tickets:read"
  | "tickets:create"
  | "tickets:manage"
  | "staff:read"
  | "staff:write"
  | "notifications:read"
  | "notifications:write"
  | "org:export"
  | "reports:read"
  | "reports:export";

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  platform_super_admin: [],
  owner: [
    "org:read",
    "org:write",
    "properties:read",
    "properties:write",
    "rooms:read",
    "rooms:write",
    "beds:read",
    "beds:write",
    "residents:read",
    "residents:write",
    "allocations:write",
    "billing:read",
    "billing:write",
    "payments:read",
    "payments:record",
    "payments:reconcile",
    "ledger:read",
    "settlements:write",
    "expenses:read",
    "expenses:write",
    "tickets:read",
    "tickets:create",
    "tickets:manage",
    "staff:read",
    "staff:write",
    "notifications:read",
    "notifications:write",
    "org:export",
    "reports:read",
    "reports:export",
  ],
  hostel_admin: [
    "org:read",
    "properties:read",
    "properties:write",
    "rooms:read",
    "rooms:write",
    "beds:read",
    "beds:write",
    "residents:read",
    "residents:write",
    "allocations:write",
    "billing:read",
    "payments:read",
    "payments:record",
    "ledger:read",
    "tickets:read",
    "tickets:create",
    "tickets:manage",
    "staff:read",
    "staff:write",
    "notifications:read",
    "notifications:write",
    "reports:read",
  ],
  warden: [
    "properties:read",
    "rooms:read",
    "beds:read",
    "beds:write",
    "residents:read",
    "allocations:write",
    "billing:read",
    "payments:read",
    "payments:record",
    "ledger:read",
    "tickets:read",
    "tickets:create",
    "tickets:manage",
  ],
  accountant: [
    "org:read",
    "properties:read",
    "residents:read",
    "billing:read",
    "billing:write",
    "payments:read",
    "payments:record",
    "payments:reconcile",
    "ledger:read",
    "settlements:write",
    "expenses:read",
    "expenses:write",
    "reports:read",
    "reports:export",
  ],
  maintenance: ["properties:read", "rooms:read", "tickets:read", "tickets:manage"],
  resident: ["tickets:create"],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  const allowed = ROLE_PERMISSIONS[role];
  return Boolean(allowed && allowed.includes(permission));
}

export function canAccessProperty(
  propertyScopeType: "all" | "selected",
  authorizedPropertyIds: readonly string[],
  targetPropertyId: string,
): boolean {
  if (propertyScopeType === "all") return true;
  return authorizedPropertyIds.includes(targetPropertyId);
}
