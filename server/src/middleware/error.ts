import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { isProd } from "../config/env.js";
import { AppError } from "../lib/errors.js";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.path} not found` } });
};

/** Postgres error codes we translate into friendly HTTP errors. */
const PG_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  "23505": { status: 409, code: "DUPLICATE", message: "A record with this value already exists" },
  "23503": { status: 409, code: "IN_USE", message: "This record is referenced by other data and cannot be changed or removed" },
  "23514": { status: 400, code: "CONSTRAINT", message: "Operation violates a data rule" },
  "22P02": { status: 400, code: "BAD_REQUEST", message: "Invalid input value" },
};

type PgLikeError = { code?: string; constraint?: string; detail?: string; cause?: unknown };

const findPgError = (err: unknown): PgLikeError | undefined => {
  let cur: unknown = err;
  for (let i = 0; i < 3 && cur && typeof cur === "object"; i++) {
    const e = cur as PgLikeError;
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) return e;
    cur = e.cause;
  }
  return undefined;
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Some fields are invalid",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }

  // Malformed JSON body or oversize payload from express.json()
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "BAD_JSON", message: "Malformed JSON body" } });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" } });
    return;
  }

  const pg = findPgError(err);
  if (pg?.code && PG_ERRORS[pg.code]) {
    const mapped = PG_ERRORS[pg.code]!;
    const message =
      pg.constraint === "stock_levels_quantity_non_negative"
        ? "Insufficient stock for this operation"
        : mapped.message;
    res.status(mapped.status).json({ error: { code: mapped.code, message } });
    return;
  }

  req.log?.error({ err }, "Unhandled error");
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong",
      // Never leak stack traces in production.
      ...(isProd ? {} : { debug: String(err?.message ?? err) }),
    },
  });
};
