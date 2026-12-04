import { NextRequest } from "next/server";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from "@/shared/auth/session-context";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { AuthService } from "../services/auth.service";
import { loginSchema, registerSchema } from "../validators/auth.validator";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: NextRequest) => {
    try {
      const body = registerSchema.parse(await req.json());
      const result = await this.authService.registerOwner(body);
      await setSessionCookie(result.sessionId);
      return okResponse(
        { organizationId: result.organizationId, userId: result.userId },
        "Organization registered successfully",
        201,
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  login = async (req: NextRequest) => {
    try {
      const body = loginSchema.parse(await req.json());
      const { sessionId, context } = await this.authService.login(body);
      await setSessionCookie(sessionId);
      return okResponse(
        {
          userId: context.userId,
          organizationId: context.organizationId,
          role: context.role,
          propertyScopeType: context.propertyScopeType,
          propertyIds: context.propertyIds,
        },
        "Logged in successfully",
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  logout = async () => {
    try {
      const ctx = await requireAuth();
      await this.authService.logout(ctx);
      await clearSessionCookie();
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
