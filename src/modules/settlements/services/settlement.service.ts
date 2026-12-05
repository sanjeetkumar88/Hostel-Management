import { auditService } from "@/modules/audit";
import type { AuthContext } from "@/shared/auth/session-context";
import { SettlementRepository } from "../repositories/settlement.repository";
import type {
  CreateCheckoutNoticeInput,
  SettleCheckoutInput,
} from "../validators/settlement.validator";

export class SettlementService {
  constructor(private readonly settlementRepo: SettlementRepository) {}

  async createNotice(ctx: AuthContext, stayId: string, input: CreateCheckoutNoticeInput) {
    const notice = await this.settlementRepo.createCheckoutNoticeTx({
      organizationId: ctx.organizationId,
      stayId,
      noticeDate: input.noticeDate,
      plannedExitDate: input.plannedExitDate,
      actorId: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: notice.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "checkout.notice_submitted",
      entityType: "checkout_notice",
      entityId: notice.id,
      afterSummary: { noticeDate: notice.noticeDate, plannedExitDate: notice.plannedExitDate },
    });

    return notice;
  }

  async settleCheckout(ctx: AuthContext, checkoutNoticeId: string, input: SettleCheckoutInput) {
    const settlement = await this.settlementRepo.settleCheckoutTx({
      organizationId: ctx.organizationId,
      checkoutNoticeId,
      damageDeducted: input.damageDeducted,
      refundAmount: input.refundAmount,
      refundMode: input.refundMode,
      actualExitDate: input.actualExitDate,
      approvedBy: ctx.userId,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: settlement.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "checkout.settled",
      entityType: "deposit_settlement",
      entityId: settlement.id,
      afterSummary: {
        depositHeld: settlement.depositHeld,
        refundAmount: settlement.refundAmount,
      },
    });

    return settlement;
  }
}
