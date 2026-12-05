import { cookies, headers } from "next/headers";
import { getRedis } from "@/infrastructure/cache/redis";
import { AuthenticationError, AuthorizationError } from "@/shared/errors/app-error";
import { verifyAccessToken } from "./jwt";
import { hasPermission, type Permission, type Role } from "./permissions";

export const ACCESS_COOKIE_NAME = "hm_access_token";
export const REFRESH_COOKIE_NAME = "hm_refresh_token";
export const ACCESS_TTL_SECONDS = 60 * 15; // 15 minutes
export const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthContext {
  tokenId: string;
  userId: string;
  organizationId: string;
  role: Role;
  propertyScopeType: "all" | "selected";
  propertyIds: string[];
}

export function refreshTokenRedisKey(jti: string): string {
  return `refresh:${jti}`;
}

export function userTokensRedisKey(organizationId: string, userId: string): string {
  return `org:${organizationId}:user_tokens:${userId}`;
}

export function userRevokedBeforeKey(organizationId: string, userId: string): string {
  return `org:${organizationId}:revoked_before:${userId}`;
}

async function extractAccessToken(): Promise<string | null> {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_COOKIE_NAME)?.value ?? null;
}

export async function requireAuth(requiredPermission?: Permission): Promise<AuthContext> {
  const token = await extractAccessToken();
  if (!token) {
    throw new AuthenticationError("Authentication required");
  }

  let claims;
  try {
    claims = await verifyAccessToken(token);
  } catch {
    throw new AuthenticationError("Invalid or expired access token");
  }

  const redis = getRedis();
  if (redis.status === "wait") {
    await redis.connect();
  }

  const revokedBefore = await redis.get(userRevokedBeforeKey(claims.orgId, claims.sub));
  if (revokedBefore && claims.iat !== undefined && claims.iat <= Number(revokedBefore)) {
    throw new AuthenticationError("Session has been revoked");
  }

  if (requiredPermission && !hasPermission(claims.role, requiredPermission)) {
    throw new AuthorizationError("Insufficient permissions for this action");
  }

  return {
    tokenId: claims.jti,
    userId: claims.sub,
    organizationId: claims.orgId,
    role: claims.role,
    propertyScopeType: claims.scope,
    propertyIds: claims.propIds,
  };
}

export async function requirePlatformAdmin(): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (ctx.role !== "platform_super_admin") {
    throw new AuthorizationError("Platform Super Admin access required");
  }
  return ctx;
}

export async function setAuthCookies(accessToken: string, refreshToken: string): Promise<void> {
  const cookieStore = await cookies();
  const secure = process.env.COOKIE_SECURE === "true";

  cookieStore.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });

  cookieStore.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: REFRESH_TTL_SECONDS,
  });
}

export async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_COOKIE_NAME);
  cookieStore.set(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: 0,
  });
}
