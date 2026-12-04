import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { handleRouteError, okResponse, paginatedResponse } from "@/shared/response/api-response";
import { PropertyService } from "../services/property.service";
import {
  createBlockSchema,
  createBuildingSchema,
  createFloorSchema,
  createPropertySchema,
  listPropertiesQuerySchema,
} from "../validators/property.validator";

export class PropertyController {
  constructor(private readonly propertyService: PropertyService) {}

  list = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("properties:read");
      const query = listPropertiesQuerySchema.parse(
        Object.fromEntries(req.nextUrl.searchParams.entries()),
      );
      const { items, total } = await this.propertyService.listProperties(ctx, query);
      return paginatedResponse(items, {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      });
    } catch (error) {
      return handleRouteError(error);
    }
  };

  create = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("properties:write");
      const body = createPropertySchema.parse(await req.json());
      const created = await this.propertyService.createProperty(ctx, body);
      return okResponse(created, "Property created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  archive = async (_req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("properties:write");
      const archived = await this.propertyService.archiveProperty(ctx, propertyId);
      return okResponse(archived, "Property archived successfully");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  hierarchy = async (_req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("properties:read");
      const data = await this.propertyService.getHierarchy(ctx, propertyId);
      return okResponse(data);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  addBuilding = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("properties:write");
      const body = createBuildingSchema.parse(await req.json());
      const created = await this.propertyService.addBuilding(ctx, propertyId, body);
      return okResponse(created, "Building created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  addFloor = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("properties:write");
      const body = createFloorSchema.parse(await req.json());
      const created = await this.propertyService.addFloor(ctx, propertyId, body);
      return okResponse(created, "Floor created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  addBlock = async (req: NextRequest, propertyId: string) => {
    try {
      const ctx = await requireAuth("properties:write");
      const body = createBlockSchema.parse(await req.json());
      const created = await this.propertyService.addBlock(ctx, propertyId, body);
      return okResponse(created, "Block created successfully", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
