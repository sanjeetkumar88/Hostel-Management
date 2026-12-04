import { SignJWT, jwtVerify } from "jose";
import type { Role } from "./permissions";

export interface AccessTokenClaims {
  sub: string;
  orgId: string;
  role: Role;
  scope: "all" | "selected";
  propIds: string[];
  jti: string;
  iat?: number;
}

export interface RefreshTokenClaims {
  sub: string;
  orgId: string;
  jti: string;
  familyId: string;
  iat?: number;
}

function getSecretKey(envVar: string): Uint8Array {
  const secret = process.env[envVar];
  if (!secret || secret.length < 32) {
    throw new Error(`${envVar} must be configured and at least 32 characters`);
  }
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(claims: Omit<AccessTokenClaims, "iat">): Promise<string> {
  return new SignJWT({
    orgId: claims.orgId,
    role: claims.role,
    scope: claims.scope,
    propIds: claims.propIds,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setJti(claims.jti)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getSecretKey("JWT_ACCESS_SECRET"));
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  const { payload } = await jwtVerify(token, getSecretKey("JWT_ACCESS_SECRET"), {
    algorithms: ["HS256"],
  });

  if (!payload.sub || typeof payload.orgId !== "string" || typeof payload.role !== "string") {
    throw new Error("Invalid access token claims");
  }

  return {
    sub: payload.sub,
    orgId: payload.orgId,
    role: payload.role as Role,
    scope: payload.scope === "selected" ? "selected" : "all",
    propIds: Array.isArray(payload.propIds) ? (payload.propIds as string[]) : [],
    jti: payload.jti ?? "",
    iat: payload.iat,
  };
}

export async function signRefreshToken(claims: Omit<RefreshTokenClaims, "iat">): Promise<string> {
  return new SignJWT({
    orgId: claims.orgId,
    familyId: claims.familyId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setJti(claims.jti)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey("JWT_REFRESH_SECRET"));
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenClaims> {
  const { payload } = await jwtVerify(token, getSecretKey("JWT_REFRESH_SECRET"), {
    algorithms: ["HS256"],
  });

  if (
    !payload.sub ||
    typeof payload.orgId !== "string" ||
    !payload.jti ||
    typeof payload.familyId !== "string"
  ) {
    throw new Error("Invalid refresh token claims");
  }

  return {
    sub: payload.sub,
    orgId: payload.orgId,
    jti: payload.jti,
    familyId: payload.familyId,
    iat: payload.iat,
  };
}
