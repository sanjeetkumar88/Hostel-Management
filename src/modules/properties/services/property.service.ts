import { auditService } from "@/modules/audit";
import { canAccessProperty } from "@/shared/auth/permissions";
import type { AuthContext } from "@/shared/auth/session-context";
import { AuthorizationError, ConflictError, NotFoundError } from "@/shared/errors/app-error";
import { PropertyRepository, type PropertyRecord } from "../repositories/property.repository";
import type {
  CreateBlockInput,
  CreateBuildingInput,
  CreateFloorInput,
  CreatePropertyInput,
  ListPropertiesQuery,
} from "../validators/property.validator";

export class PropertyService {
  constructor(private readonly propertyRepo: PropertyRepository) {}

  async listProperties(ctx: AuthContext, query: ListPropertiesQuery) {
    return this.propertyRepo.list({
      organizationId: ctx.organizationId,
      propertyScopeType: ctx.propertyScopeType,
      authorizedPropertyIds: ctx.propertyIds,
      includeArchived: query.includeArchived,
      page: query.page,
      limit: query.limit,
    });
  }

  async createProperty(ctx: AuthContext, input: CreatePropertyInput): Promise<PropertyRecord> {
    const existing = await this.propertyRepo.findByCode(ctx.organizationId, input.code);
    if (existing) {
      throw new ConflictError("DUPLICATE_RESOURCE", `Property code '${input.code}' already exists`);
    }

    const created = await this.propertyRepo.create({
      organizationId: ctx.organizationId,
      ...input,
    });

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId: created.id,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "property.created",
      entityType: "property",
      entityId: created.id,
      afterSummary: { name: created.name, code: created.code },
    });

    return created;
  }

  async archiveProperty(ctx: AuthContext, propertyId: string): Promise<PropertyRecord> {
    this.assertPropertyAccess(ctx, propertyId);

    const existing = await this.propertyRepo.findById(ctx.organizationId, propertyId);
    if (!existing) {
      throw new NotFoundError("Property not found");
    }

    const archived = await this.propertyRepo.archive(ctx.organizationId, propertyId);
    if (!archived) {
      throw new ConflictError("BUSINESS_RULE_VIOLATION", "Property is already archived");
    }

    await auditService.record({
      organizationId: ctx.organizationId,
      propertyId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "property.archived",
      entityType: "property",
      entityId: propertyId,
    });

    return archived;
  }

  async addBuilding(ctx: AuthContext, propertyId: string, input: CreateBuildingInput) {
    this.assertPropertyAccess(ctx, propertyId);
    const prop = await this.propertyRepo.findById(ctx.organizationId, propertyId);
    if (!prop || prop.archivedAt) {
      throw new NotFoundError("Active property not found");
    }

    return this.propertyRepo.createBuilding({
      organizationId: ctx.organizationId,
      propertyId,
      name: input.name,
      sortOrder: input.sortOrder,
    });
  }

  async addFloor(ctx: AuthContext, propertyId: string, input: CreateFloorInput) {
    this.assertPropertyAccess(ctx, propertyId);
    const building = await this.propertyRepo.findBuilding(
      ctx.organizationId,
      propertyId,
      input.buildingId,
    );
    if (!building) {
      throw new NotFoundError("Building not found in this property");
    }

    return this.propertyRepo.createFloor({
      organizationId: ctx.organizationId,
      propertyId,
      buildingId: input.buildingId,
      name: input.name,
      sortOrder: input.sortOrder,
    });
  }

  async addBlock(ctx: AuthContext, propertyId: string, input: CreateBlockInput) {
    this.assertPropertyAccess(ctx, propertyId);
    const building = await this.propertyRepo.findBuilding(
      ctx.organizationId,
      propertyId,
      input.buildingId,
    );
    if (!building) {
      throw new NotFoundError("Building not found in this property");
    }

    return this.propertyRepo.createBlock({
      organizationId: ctx.organizationId,
      propertyId,
      buildingId: input.buildingId,
      name: input.name,
      sortOrder: input.sortOrder,
    });
  }

  async getHierarchy(ctx: AuthContext, propertyId: string) {
    this.assertPropertyAccess(ctx, propertyId);
    const prop = await this.propertyRepo.findById(ctx.organizationId, propertyId);
    if (!prop) {
      throw new NotFoundError("Property not found");
    }
    const buildings = await this.propertyRepo.getHierarchy(ctx.organizationId, propertyId);
    return { property: prop, buildings };
  }

  private assertPropertyAccess(ctx: AuthContext, propertyId: string) {
    if (!canAccessProperty(ctx.propertyScopeType, ctx.propertyIds, propertyId)) {
      throw new AuthorizationError("You do not have access to this property");
    }
  }
}
