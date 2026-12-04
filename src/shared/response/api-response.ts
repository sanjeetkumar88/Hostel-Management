import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "@/config/logger";
import { AppError } from "@/shared/errors/app-error";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function okResponse<T>(data: T, message = "Success", status = 200) {
  return NextResponse.json({ success: true, message, data }, { status });
}

export function paginatedResponse<T>(data: T[], pagination: PaginationMeta) {
  return NextResponse.json({ success: true, data, pagination }, { status: 200 });
}

export function handleRouteError(error: unknown, requestId?: string) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        message: "Request validation failed",
        error: {
          code: "VALIDATION_ERROR",
          details: error.flatten().fieldErrors,
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        message: error.message,
        error: {
          code: error.code,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode },
    );
  }

  logger.error({ err: error, requestId }, "Unhandled route error");
  return NextResponse.json(
    {
      success: false,
      message: "An unexpected internal error occurred",
      error: { code: "INTERNAL_SERVER_ERROR" },
    },
    { status: 500 },
  );
}
