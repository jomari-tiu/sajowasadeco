import type { RequestHandler } from "express";
import { z } from "zod";

type Schemas = { body?: z.ZodType; query?: z.ZodType; params?: z.ZodType };

/**
 * Validates and sanitizes request input. Unknown keys are stripped by zod objects,
 * so handlers only ever see the fields they declared.
 * Parsed query/params are stored on res.locals (Express 5 makes req.query read-only).
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    if (schemas.params) res.locals.params = schemas.params.parse(req.params);
    if (schemas.query) res.locals.query = schemas.query.parse(req.query);
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    next();
  };

export const idParams = z.object({ id: z.uuid({ message: "Invalid id" }) });
export type IdParams = z.infer<typeof idParams>;

/** Optional free text: trims, and turns empty strings into null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));
