import type { RequestHandler } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { AppError } from "../lib/errors.js";

const limitHandler: RequestHandler = () => {
  throw new AppError(429, "Too many requests, please try again later", "RATE_LIMITED");
};

/** General API limit per IP. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res, next) => limitHandler(req, res, next),
});

/** Strict limit on login to slow down password guessing (per IP + email). */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase() : "";
    return `${ipKeyGenerator(req.ip ?? "unknown")}:${email}`;
  },
  handler: (req, res, next) => limitHandler(req, res, next),
});

/**
 * CSRF defence-in-depth (alongside SameSite=strict cookies + CORS allowlist):
 * state-changing requests must be JSON. HTML forms on other sites cannot send
 * application/json without a CORS preflight, which our allowlist rejects.
 */
export const requireJsonForMutations: RequestHandler = (req, _res, next) => {
  const mutating = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  const hasBody = Number(req.headers["content-length"] ?? 0) > 0 || req.headers["transfer-encoding"];
  if (mutating && hasBody && !req.is("application/json")) {
    throw new AppError(415, "Content-Type must be application/json", "UNSUPPORTED_MEDIA_TYPE");
  }
  next();
};
