import { describe, it, expect } from "vitest";
import { ZodError, z } from "zod";
import { ConflictError } from "@/shared/errors/app-error";
import { handleRouteError, okResponse } from "@/shared/response/api-response";

describe("api-response helpers", () => {
  it("returns standardized success envelope", async () => {
    const res = okResponse({ id: "123" }, "Created", 201);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toEqual({
      success: true,
      message: "Created",
      data: { id: "123" },
    });
  });

  it("maps AppError to standardized error envelope", async () => {
    const res = handleRouteError(new ConflictError("BED_NOT_AVAILABLE", "Bed is occupied"));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body).toEqual({
      success: false,
      message: "Bed is occupied",
      error: { code: "BED_NOT_AVAILABLE" },
    });
  });

  it("maps ZodError to 400 VALIDATION_ERROR", async () => {
    const schema = z.object({ name: z.string().min(2) });
    let caught: unknown;
    try {
      schema.parse({ name: "" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ZodError);
    const res = handleRouteError(caught);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });
});
