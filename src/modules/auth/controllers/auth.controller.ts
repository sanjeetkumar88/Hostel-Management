import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  requireAuth,
  setAuthCookies,
} from "@/shared/auth/session-context";
import { AuthenticationError, RateLimitError } from "@/shared/errors/app-error";
import { clearRateLimit, enforceRateLimit, getClientIp } from "@/shared/http/rate-limit";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { AuthService } from "../services/auth.service";
import { loginSchema, registerSchema } from "../validators/auth.validator";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: NextRequest) => {
    try {
      const ip = getClientIp(req);
      await enforceRateLimit({
        key: `auth:register:${ip}`,
        maxAttempts: 5,
        windowSeconds: 900,
        lockoutSeconds: 900,
      });
      const body = registerSchema.parse(await req.json());
      const result = await this.authService.registerOwner(body);
      await setAuthCookies(result.tokens.accessToken, result.tokens.refreshToken);
      return okResponse(
        {
          organizationId: result.organizationId,
          userId: result.userId,
          accessToken: result.tokens.accessToken,
        },
        "Organization registered successfully",
        201,
      );
    } catch (error) {
      const res = handleRouteError(error);
      if (error instanceof RateLimitError) {
        res.headers.set("Retry-After", String(error.retryAfterSeconds));
      }
      return res;
    }
  };

  login = async (req: NextRequest) => {
    try {
      const body = loginSchema.parse(await req.json());
      const ip = getClientIp(req);
      const rateKey = `auth:login:${ip}:${body.email.toLowerCase()}`;
      await enforceRateLimit({
        key: rateKey,
        maxAttempts: 8,
        windowSeconds: 900,
        lockoutSeconds: 900,
      });
      const { tokens, context } = await this.authService.login(body);
      await clearRateLimit(rateKey);
      await setAuthCookies(tokens.accessToken, tokens.refreshToken);
      return okResponse(
        {
          userId: context.userId,
          organizationId: context.organizationId,
          role: context.role,
          propertyScopeType: context.propertyScopeType,
          propertyIds: context.propertyIds,
          redirectTo: context.role === "platform_super_admin" ? "/platform" : "/dashboard",
          accessToken: tokens.accessToken,
        },
        "Logged in successfully",
      );
    } catch (error) {
      const res = handleRouteError(error);
      if (error instanceof RateLimitError) {
        res.headers.set("Retry-After", String(error.retryAfterSeconds));
      }
      return res;
    }
  };

  refresh = async () => {
    try {
      const cookieStore = await cookies();
      const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
      if (!refreshToken) {
        throw new AuthenticationError("Refresh token missing");
      }

      const { tokens, context } = await this.authService.refresh(refreshToken);
      await setAuthCookies(tokens.accessToken, tokens.refreshToken);
      return okResponse(
        {
          userId: context.userId,
          organizationId: context.organizationId,
          role: context.role,
          accessToken: tokens.accessToken,
        },
        "Token refreshed successfully",
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  logout = async () => {
    try {
      const ctx = await requireAuth();
      const cookieStore = await cookies();
      const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
      await this.authService.logout(ctx, refreshToken);
      await clearAuthCookies();
      return okResponse(null, "Logged out successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  me = async () => {
    try {
      const ctx = await requireAuth();
      return okResponse({
        userId: ctx.userId,
        organizationId: ctx.organizationId,
        role: ctx.role,
        propertyScopeType: ctx.propertyScopeType,
        propertyIds: ctx.propertyIds,
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
