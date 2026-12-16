import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { env } from "../config/env.js";
import { db } from "../db/index.js";
import { users, type Role } from "../db/schema.js";
import { forbidden, unauthorized } from "../lib/errors.js";

export const AUTH_COOKIE = "access_token";

export type AuthUser = { id: string; name: string; email: string; role: Role };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const signToken = (userId: string) =>
  jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    expiresIn: `${env.JWT_EXPIRES_IN_HOURS}h`,
    algorithm: "HS256",
  });

/**
 * Reads the JWT from the httpOnly cookie, verifies it, and re-loads the user
 * from the DB on every request so deactivated users / role changes apply immediately.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw unauthorized();

  let userId: string;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !payload.sub) throw new Error("bad payload");
    userId = payload.sub;
  } catch {
    throw unauthorized("Session expired, please log in again");
  }

  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user || !user.isActive) throw unauthorized("Account is disabled or no longer exists");

  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
};

/** Role-based access control. Use after requireAuth. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };

export const canWriteMasterData = requireRole("admin");
export const canRecordMovements = requireRole("admin", "staff");
