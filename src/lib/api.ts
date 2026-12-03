import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * Typed HTTP error thrown by guards / handlers and translated into the
 * standard JSON error envelope by `handle()`.
 */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const errors = {
  unauthenticated: () =>
    new HttpError(401, "UNAUTHENTICATED", "You must be signed in."),
  forbidden: (message = "You do not have permission to do that.") =>
    new HttpError(403, "FORBIDDEN", message),
  notFound: (what = "Resource") =>
    new HttpError(404, "NOT_FOUND", `${what} not found.`),
  conflict: (message: string) => new HttpError(409, "CONFLICT", message),
  badRequest: (message: string, details?: unknown) =>
    new HttpError(400, "BAD_REQUEST", message, details),
  rateLimited: (message = "Too many requests. Please slow down.") =>
    new HttpError(429, "RATE_LIMITED", message),
};

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return NextResponse.json({ error: { code, message, details } }, { status });
}

/**
 * Wrap a route handler body so thrown HttpErrors, Zod validation errors, and
 * unexpected errors all become a consistent `{ error: { code, message } }`
 * envelope with the right status code.
 */
export async function handle(
  fn: () => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.status, err.code, err.message, err.details);
    }
    if (err instanceof ZodError) {
      return errorResponse(
        400,
        "VALIDATION_ERROR",
        err.issues[0]?.message && err.issues[0].path.length
          ? `${err.issues[0].path.join(".")}: ${err.issues[0].message}`
          : "The request body was invalid.",
        {
          ...err.flatten(),
          issues: err.issues.map((i) => ({ path: i.path.map(String), message: i.message })),
        },
      );
    }
    console.error("Unhandled API error:", err);
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Something went wrong on our end.",
    );
  }
}

/** Parse pagination params with sane defaults and hard caps. */
export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const rawSize = Number(searchParams.get("pageSize")) || 20;
  const pageSize = Math.min(100, Math.max(1, rawSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
