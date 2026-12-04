import { describe, it, expect } from "vitest";
import { canAccessProperty, hasPermission } from "@/shared/auth/permissions";

describe("RBAC permissions and property scope", () => {
  it("allows owner to manage properties, staff, and finance", () => {
    expect(hasPermission("owner", "properties:write")).toBe(true);
    expect(hasPermission("owner", "staff:write")).toBe(true);
    expect(hasPermission("owner", "settlements:write")).toBe(true);
  });

  it("denies maintenance staff access to resident KYC, billing, and staff management", () => {
    expect(hasPermission("maintenance", "tickets:manage")).toBe(true);
    expect(hasPermission("maintenance", "residents:read")).toBe(false);
    expect(hasPermission("maintenance", "billing:read")).toBe(false);
    expect(hasPermission("maintenance", "ledger:read")).toBe(false);
    expect(hasPermission("maintenance", "staff:write")).toBe(false);
  });

  it("enforces property-level scope for selected-property staff", () => {
    expect(canAccessProperty("all", [], "prop-1")).toBe(true);
    expect(canAccessProperty("selected", ["prop-1"], "prop-1")).toBe(true);
    expect(canAccessProperty("selected", ["prop-1"], "prop-2")).toBe(false);
  });
});
