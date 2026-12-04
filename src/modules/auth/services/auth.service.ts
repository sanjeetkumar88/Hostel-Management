import crypto from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { getRedis } from "@/infrastructure/cache/redis";
import { auditService } from "@/modules/audit";
import { AuthenticationError } from "@/shared/errors/app-error";
import {
  SESSION_TTL_SECONDS,
  sessionRedisKey,
  userSessionsRedisKey,
  type AuthContext,
} from "@/shared/auth/session-context";
import { AuthRepository } from "../repositories/auth.repository";
import type { LoginInput, RegisterInput } from "../validators/auth.validator";

export class AuthService {
  constructor(private readonly authRepo: AuthRepository) {}

  async registerOwner(input: RegisterInput): Promise<{
    organizationId: string;
    userId: string;
    sessionId: string;
  }> {
    const passwordHash = await hash(input.password);
    const { organizationId, userId } = await this.authRepo.createOrganizationWithOwner({
      organizationName: input.organizationName,
      mode: input.mode,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
    });

    const sessionId = await this.createSession({
      userId,
      organizationId,
      role: "owner",
      propertyScopeType: "all",
      propertyIds: [],
    });

    await auditService.record({
      organizationId,
      actorId: userId,
      actorRole: "owner",
      action: "auth.org_registered",
      entityType: "organization",
      entityId: organizationId,
      afterSummary: { mode: input.mode },
    });

    return { organizationId, userId, sessionId };
  }

  async login(input: LoginInput): Promise<{ sessionId: string; context: AuthContext }> {
    const user = await this.authRepo.findUserByEmail(input.email);
    if (!user || user.userStatus !== "active" || user.revokedAt) {
      throw new AuthenticationError("Invalid email or password");
    }

    const valid = await verify(user.passwordHash, input.password);
    if (!valid) {
      throw new AuthenticationError("Invalid email or password");
    }

    const sessionId = await this.createSession({
      userId: user.userId,
      organizationId: user.organizationId,
      role: user.role,
      propertyScopeType: user.propertyScopeType,
      propertyIds: user.propertyIds,
    });

    const context: AuthContext = {
      sessionId,
      userId: user.userId,
      organizationId: user.organizationId,
      role: user.role,
      propertyScopeType: user.propertyScopeType,
      propertyIds: user.propertyIds,
    };

    await auditService.record({
      organizationId: user.organizationId,
      actorId: user.userId,
      actorRole: user.role,
      action: "auth.login_success",
      entityType: "user",
      entityId: user.userId,
    });

    return { sessionId, context };
  }

  async logout(ctx: AuthContext): Promise<void> {
    const redis = getRedis();
    if (redis.status === "wait") await redis.connect();
    await redis.del(sessionRedisKey(ctx.sessionId));
    await redis.srem(userSessionsRedisKey(ctx.organizationId, ctx.userId), ctx.sessionId);
  }

  async revokeAllUserSessions(organizationId: string, userId: string): Promise<void> {
    const redis = getRedis();
    if (redis.status === "wait") await redis.connect();
    const setKey = userSessionsRedisKey(organizationId, userId);
    const sessionIds = await redis.smembers(setKey);
    if (sessionIds.length > 0) {
      await redis.del(...sessionIds.map(sessionRedisKey));
    }
    await redis.del(setKey);
  }

  private async createSession(data: Omit<AuthContext, "sessionId">): Promise<string> {
    const sessionId = crypto.randomUUID();
    const redis = getRedis();
    if (redis.status === "wait") await redis.connect();

    const payload: AuthContext = { sessionId, ...data };
    await redis.set(sessionRedisKey(sessionId), JSON.stringify(payload), "EX", SESSION_TTL_SECONDS);
    const setKey = userSessionsRedisKey(data.organizationId, data.userId);
    await redis.sadd(setKey, sessionId);
    await redis.expire(setKey, SESSION_TTL_SECONDS);

    return sessionId;
  }
}
