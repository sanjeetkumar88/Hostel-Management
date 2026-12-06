import crypto from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/infrastructure/database/connection";
import { refreshTokens, userRevocations } from "@/infrastructure/database/schema";
import { auditService } from "@/modules/audit";
import { AuthenticationError } from "@/shared/errors/app-error";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "@/shared/auth/jwt";
import {
  REFRESH_TTL_SECONDS,
  type AuthContext,
} from "@/shared/auth/session-context";
import type { Role } from "@/shared/auth/permissions";
import { AuthRepository } from "../repositories/auth.repository";
import type { LoginInput, RegisterInput } from "../validators/auth.validator";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  constructor(private readonly authRepo: AuthRepository) {}

  async registerOwner(input: RegisterInput): Promise<{
    organizationId: string;
    userId: string;
    tokens: TokenPair;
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

    const tokens = await this.issueTokenPair({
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

    return { organizationId, userId, tokens };
  }

  async login(input: LoginInput): Promise<{ tokens: TokenPair; context: AuthContext }> {
    if (
      process.env.NODE_ENV === "production" &&
      input.password === "ChangeMeSuperAdmin123!"
    ) {
      throw new AuthenticationError("Default seed password is disabled in production");
    }

    // 1. Check Platform Super Admin first
    const platformAdmin = await this.authRepo.findPlatformAdminByEmail(input.email);
    if (platformAdmin) {
      if (platformAdmin.status !== "active") {
        throw new AuthenticationError("Invalid email or password");
      }
      const validAdmin = await verify(platformAdmin.passwordHash, input.password);
      if (!validAdmin) {
        throw new AuthenticationError("Invalid email or password");
      }

      const tokens = await this.issueTokenPair({
        userId: platformAdmin.id,
        organizationId: "platform",
        role: "platform_super_admin",
        propertyScopeType: "all",
        propertyIds: [],
      });

      return {
        tokens,
        context: {
          tokenId: "",
          userId: platformAdmin.id,
          organizationId: "platform",
          role: "platform_super_admin",
          propertyScopeType: "all",
          propertyIds: [],
        },
      };
    }

    // 2. Otherwise authenticate tenant staff/owner/resident
    const user = await this.authRepo.findUserByEmail(input.email);
    if (!user || user.userStatus !== "active" || user.revokedAt) {
      throw new AuthenticationError("Invalid email or password");
    }

    const valid = await verify(user.passwordHash, input.password);
    if (!valid) {
      throw new AuthenticationError("Invalid email or password");
    }

    const tokens = await this.issueTokenPair({
      userId: user.userId,
      organizationId: user.organizationId,
      role: user.role,
      propertyScopeType: user.propertyScopeType,
      propertyIds: user.propertyIds,
    });

    const context: AuthContext = {
      tokenId: "",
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

    return { tokens, context };
  }

  async refresh(refreshToken: string): Promise<{ tokens: TokenPair; context: AuthContext }> {
    let claims;
    try {
      claims = await verifyRefreshToken(refreshToken);
    } catch {
      throw new AuthenticationError("Invalid or expired refresh token");
    }

    const db = getDb();
    const existingRows = await db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.jti, claims.jti), isNull(refreshTokens.revokedAt)))
      .limit(1);

    const stored = existingRows[0];
    if (!stored || stored.expiresAt < new Date()) {
      // Reuse or revoked/expired token: invalidate all tokens for this user immediately
      await this.revokeAllUserSessions(claims.orgId, claims.sub);
      throw new AuthenticationError("Refresh token reuse detected or session revoked");
    }

    // Consume old refresh token (one-time rotation)
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.jti, claims.jti));

    if (claims.orgId === "platform") {
      const admin = await this.authRepo.findPlatformAdminById(claims.sub);
      if (!admin || admin.status !== "active") {
        await this.revokeAllUserSessions("platform", claims.sub);
        throw new AuthenticationError("Platform admin account is no longer active");
      }
      const tokens = await this.issueTokenPair(
        {
          userId: admin.id,
          organizationId: "platform",
          role: "platform_super_admin",
          propertyScopeType: "all",
          propertyIds: [],
        },
        claims.familyId,
      );
      return {
        tokens,
        context: {
          tokenId: "",
          userId: admin.id,
          organizationId: "platform",
          role: "platform_super_admin",
          propertyScopeType: "all",
          propertyIds: [],
        },
      };
    }

    const user = await this.authRepo.findActiveUserById(claims.orgId, claims.sub);
    if (!user || user.userStatus !== "active" || user.revokedAt) {
      await this.revokeAllUserSessions(claims.orgId, claims.sub);
      throw new AuthenticationError("User account is no longer active");
    }

    const tokens = await this.issueTokenPair(
      {
        userId: user.userId,
        organizationId: user.organizationId,
        role: user.role,
        propertyScopeType: user.propertyScopeType,
        propertyIds: user.propertyIds,
      },
      claims.familyId,
    );

    return {
      tokens,
      context: {
        tokenId: "",
        userId: user.userId,
        organizationId: user.organizationId,
        role: user.role,
        propertyScopeType: user.propertyScopeType,
        propertyIds: user.propertyIds,
      },
    };
  }

  async logout(ctx: AuthContext, refreshToken?: string): Promise<void> {
    const db = getDb();

    if (refreshToken) {
      try {
        const claims = await verifyRefreshToken(refreshToken);
        await db
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(eq(refreshTokens.jti, claims.jti));
      } catch {
        // Ignore invalid refresh token during logout
      }
    }

    const nowEpoch = Math.floor(Date.now() / 1000);
    await db
      .insert(userRevocations)
      .values({
        userId: ctx.userId,
        organizationId: ctx.organizationId,
        revokedBefore: nowEpoch,
      })
      .onConflictDoUpdate({
        target: userRevocations.userId,
        set: { revokedBefore: nowEpoch, updatedAt: new Date() },
      });
  }

  async revokeAllUserSessions(organizationId: string, userId: string): Promise<void> {
    const db = getDb();
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));

    const nowEpoch = Math.floor(Date.now() / 1000);
    await db
      .insert(userRevocations)
      .values({
        userId,
        organizationId,
        revokedBefore: nowEpoch,
      })
      .onConflictDoUpdate({
        target: userRevocations.userId,
        set: { revokedBefore: nowEpoch, updatedAt: new Date() },
      });
  }

  private async issueTokenPair(
    data: {
      userId: string;
      organizationId: string;
      role: Role;
      propertyScopeType: "all" | "selected";
      propertyIds: string[];
    },
    existingFamilyId?: string,
  ): Promise<TokenPair> {
    const accessJti = crypto.randomUUID();
    const refreshJti = crypto.randomUUID();
    const familyId = existingFamilyId ?? crypto.randomUUID();

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({
        sub: data.userId,
        orgId: data.organizationId,
        role: data.role,
        scope: data.propertyScopeType,
        propIds: data.propertyIds,
        jti: accessJti,
      }),
      signRefreshToken({
        sub: data.userId,
        orgId: data.organizationId,
        jti: refreshJti,
        familyId,
      }),
    ]);

    const db = getDb();
    await db.insert(refreshTokens).values({
      jti: refreshJti,
      organizationId: data.organizationId,
      userId: data.userId,
      familyId,
      expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
    });

    return { accessToken, refreshToken };
  }
}
