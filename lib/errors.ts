import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg = "Validation failed", details?: unknown) => new ApiError(400, "validation_error", msg, details);
export const unauthorized = (msg = "Authentication required") => new ApiError(401, "unauthorized", msg);
export const forbidden = (msg = "Forbidden") => new ApiError(403, "forbidden", msg);
export const notFound = (msg = "Not found") => new ApiError(404, "not_found", msg);
export const conflict = (msg = "Conflict") => new ApiError(409, "conflict", msg);
export const paymentRequired = (msg = "Payment declined") => new ApiError(402, "payment_declined", msg);

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Validation failed", details } },
      { status: 400 },
    );
  }
  const e = err as { code?: number; name?: string; message?: string };
  if (e?.code === 11000) {
    return NextResponse.json({ ok: false, error: { code: "conflict", message: "Duplicate resource" } }, { status: 409 });
  }
  if (e?.name === "CastError") {
    return NextResponse.json({ ok: false, error: { code: "validation_error", message: "Invalid identifier" } }, { status: 400 });
  }
  console.error("[api] unhandled error", err);
  return NextResponse.json({ ok: false, error: { code: "internal_error", message: "Internal server error" } }, { status: 500 });
}

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ ok: true, data, ...(meta ? { meta } : {}) }, { status });
}
