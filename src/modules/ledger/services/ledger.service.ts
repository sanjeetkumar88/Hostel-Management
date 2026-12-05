import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, NotFoundError } from "@/shared/errors/app-error";
import { LedgerRepository } from "../repositories/ledger.repository";

export class LedgerService {
  constructor(private readonly ledgerRepo: LedgerRepository) {}

  async getStayLedger(ctx: AuthContext, stayId: string) {
    const stay = await this.ledgerRepo.getStay(ctx.organizationId, stayId);
    if (!stay) throw new NotFoundError("Stay not found");
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, stay.propertyId)) {
      throw new AuthorizationError("You do not have access to this stay's property");
    }
    return this.ledgerRepo.getStayLedger(ctx.organizationId, stayId);
  }
}
