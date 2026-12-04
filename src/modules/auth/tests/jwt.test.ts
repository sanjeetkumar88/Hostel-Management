import { describe, it, expect, beforeAll } from "vitest";
import {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/shared/auth/jwt";

describe("JWT access and refresh tokens", () => {
  beforeAll(() => {
    process.env.JWT_ACCESS_SECRET = "test-access-secret-key-at-least-32-chars-long";
    process.env.JWT_REFRESH_SECRET = "test-refresh-secret-key-at-least-32-chars-long";
  });

  it("signs and verifies access token claims", async () => {
    const token = await signAccessToken({
      sub: "user-1",
      orgId: "org-1",
      role: "owner",
      scope: "all",
      propIds: [],
      jti: "jti-access-1",
    });

    const claims = await verifyAccessToken(token);
    expect(claims.sub).toBe("user-1");
    expect(claims.orgId).toBe("org-1");
    expect(claims.role).toBe("owner");
    expect(claims.jti).toBe("jti-access-1");
  });

  it("signs and verifies refresh token claims", async () => {
    const token = await signRefreshToken({
      sub: "user-1",
      orgId: "org-1",
      jti: "jti-refresh-1",
      familyId: "fam-1",
    });

    const claims = await verifyRefreshToken(token);
    expect(claims.sub).toBe("user-1");
    expect(claims.orgId).toBe("org-1");
    expect(claims.jti).toBe("jti-refresh-1");
    expect(claims.familyId).toBe("fam-1");
  });

  it("rejects access token verified as refresh token (secret separation)", async () => {
    const accessToken = await signAccessToken({
      sub: "user-1",
      orgId: "org-1",
      role: "owner",
      scope: "all",
      propIds: [],
      jti: "jti-access-2",
    });

    await expect(verifyRefreshToken(accessToken)).rejects.toThrow();
  });
});
