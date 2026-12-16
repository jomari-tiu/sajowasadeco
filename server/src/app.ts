import express, { Router } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { apiLimiter, requireJsonForMutations } from "./middleware/security.js";
import { authRouter } from "./modules/auth.routes.js";
import { usersRouter } from "./modules/users.routes.js";
import { categoriesRouter, locationsRouter, suppliersRouter } from "./modules/master-data.routes.js";
import { itemsRouter } from "./modules/items.routes.js";
import { movementsRouter } from "./modules/movements.routes.js";
import { reportsRouter } from "./modules/reports.routes.js";

export function createApp() {
  const app = express();

  // Only trust X-Forwarded-For when explicitly configured (otherwise clients could spoof IPs to dodge rate limits).
  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");

  app.use(
    pinoHttp({
      logger,
      // Never log cookies or auth headers.
      redact: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
    }),
  );
  app.use(helmet()); // secure HTTP headers (CSP, HSTS, no-sniff, frameguard, ...)
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || env.CORS_ORIGINS.includes(origin)),
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: "100kb" })); // small body limit blocks oversized payload attacks
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const api = Router();
  api.use(apiLimiter);
  api.use(requireJsonForMutations);

  api.use("/auth", authRouter);

  // Everything below requires a valid session.
  api.use(requireAuth);
  api.use("/users", usersRouter);
  api.use("/categories", categoriesRouter);
  api.use("/locations", locationsRouter);
  api.use("/suppliers", suppliersRouter);
  api.use("/items", itemsRouter);
  api.use("/movements", movementsRouter);
  api.use("/reports", reportsRouter);

  app.use("/api", api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
