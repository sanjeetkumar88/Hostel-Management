import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, BusinessRuleError, NotFoundError } from "@/shared/errors/app-error";
import { ResidentRepository } from "../repositories/resident.repository";
import type {
  CreateResidentInput,
  ListResidentsQuery,
  RegisterDocumentInput,
} from "../validators/resident.validator";

export class ResidentService {
  constructor(private readonly residentRepo: ResidentRepository) {}

  async listResidents(ctx: AuthContext, query: ListResidentsQuery) {
    if (query.propertyId && !canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, query.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    return this.residentRepo.list({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      propertyId: query.propertyId,
      search: query.search,
      page: query.page,
      limit: query.limit,
    });
  }

  async onboardResident(ctx: AuthContext, input: CreateResidentInput) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, input.propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }

    // Resumable onboarding: return existing record if interrupted onboarding is retried for same phone
    const existing = await this.residentRepo.findByPhone(
      ctx.organizationId,
      input.propertyId,
      input.phone,
    );
    if (existing) {
      return { resident: existing, resumed: true };
    }

    const created = await this.residentRepo.create({
      organizationId: ctx.organizationId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: input.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "resident.onboarded",
      entityType: "resident",
      entityId: created.id,
      afterSummary: { fullName: created.fullName },
    });

    return { resident: created, resumed: false };
  }

  async registerDocument(ctx: AuthContext, residentId: string, input: RegisterDocumentInput) {
    const resident = await this.residentRepo.findById(ctx.organizationId, residentId);
    if (!resident) {
      throw new NotFoundError("Resident not found");
    }
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, resident.propertyId)) {
      throw new AuthorizationError("You do not have access to this resident's property");
    }

    const expectedPrefix = `${ctx.organizationId}/residents/${residentId}/`;
    if (!input.s3Key.startsWith(expectedPrefix)) {
      throw new BusinessRuleError("Document storage key must be scoped to organization and resident");
    }

    if (input.s3Key.includes(".")) {
      const ext = input.s3Key.split(".").pop()?.toLowerCase() ?? "";
      if (!["pdf", "jpg", "jpeg", "png"].includes(ext)) {
        throw new BusinessRuleError("Only PDF, JPG, and PNG documents are permitted");
      }
    }

    const doc = await this.residentRepo.addDocument({
      organizationId: ctx.organizationId,
      residentId,
      docType: input.docType,
      s3Key: input.s3Key,
      verificationStatus: input.verificationStatus,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: resident.propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "resident.document_registered",
      entityType: "resident_document",
      entityId: doc.id,
      afterSummary: { docType: doc.docType, verificationStatus: doc.verificationStatus },
    });

    return doc;
  }
}
