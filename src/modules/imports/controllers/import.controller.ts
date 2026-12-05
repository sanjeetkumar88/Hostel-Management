import { NextRequest } from "next/server";
import { requireAuth } from "@/shared/auth/session-context";
import { executeIdempotent } from "@/shared/http/idempotency";
import { handleRouteError, okResponse } from "@/shared/response/api-response";
import { ImportService } from "../services/import.service";
import { dryRunImportSchema, inventoryImportSchema } from "../validators/import.validator";

export class ImportController {
  constructor(private readonly importService: ImportService) {}

  dryRun = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("residents:write");
      const body = dryRunImportSchema.parse(await req.json());
      const result = await this.importService.dryRunCsv(ctx, body);
      return okResponse(result, "Dry-run validation completed (no live records written)", 201);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  getBatch = async (_req: NextRequest, batchId: string) => {
    try {
      const ctx = await requireAuth("residents:read");
      const result = await this.importService.getBatch(ctx, batchId);
      return okResponse(result);
    } catch (error) {
      return handleRouteError(error);
    }
  };

  commit = async (req: NextRequest, batchId: string) => {
    try {
      const ctx = await requireAuth("residents:write");
      return await executeIdempotent(
        req,
        ctx,
        `POST:/api/v1/imports/${batchId}/commit`,
        { batchId },
        async () => {
          const result = await this.importService.commitBatch(ctx, batchId);
          return {
            status: 200,
            body: {
              success: true,
              message: result.alreadyCommitted
                ? "Batch was already committed"
                : `Committed ${result.committedCount} staged resident(s)`,
              data: result,
            },
          };
        },
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };

  dryRunInventory = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("properties:write");
      const body = inventoryImportSchema.parse(await req.json());
      const result = await this.importService.dryRunInventoryCsv(ctx, body);
      return okResponse(result, "Inventory CSV dry-run completed");
    } catch (error) {
      return handleRouteError(error);
    }
  };

  commitInventory = async (req: NextRequest) => {
    try {
      const ctx = await requireAuth("properties:write");
      const body = inventoryImportSchema.parse(await req.json());
      const result = await this.importService.commitInventoryCsv(ctx, body);
      return okResponse(
        result,
        `Created ${result.roomsCreated} room(s) and ${result.bedsCreated} bed(s)`,
        201,
      );
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
