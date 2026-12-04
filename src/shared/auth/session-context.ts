import { cookies } from "next/headers";
import { getRedis } from "@/infrastructure/cache/redis";
import { AuthenticationError, AuthorizationError } from "@/shared/errors/app-error";
import { hasPermission, type Permission, type Role } from "./permissions";

export const SESSION_COOKIE_NAME = "hm_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthContext {
  sessionId: string;
  userId: string;
  organizationId: string;
  role: Role;
  propertyScopeType: "all" | "selected";
  propertyIds: string[];
}

export function sessionRedisKey(sessionId: string): string {
  return `session:${sessionId}`;
}

export function userSessionsRedisKey(organizationId: string, userId: string): string {
  return `org:${organizationId}:user_sessions:${userId}`;
}

export async function requireAuth(requiredPermission?: Permission): Promise<AuthContext> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionId) {
    throw new AuthenticationError("Authentication required");
  }

  const redis = getRedis();
  if (redis.status === "wait") {
    await redis.connect();
  }

  const raw = await redis.get(sessionRedisKey(sessionId));
  if (!raw) {
    throw new AuthenticationError("Session expired or revoked");
  }

  const ctx = JSON.parse(raw) as AuthContext;
  if (requiredPermission && !hasPermission(ctx.role, requiredPermission)) {
    throw new AuthorizationError("Insufficient permissions for this action");
  }

  return ctx;
}

export async function setSessionCookie(sessionId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
