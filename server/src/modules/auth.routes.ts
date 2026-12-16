import { Router, type CookieOptions } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { env, isProd } from "../config/env.js";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { AUTH_COOKIE, requireAuth, signToken } from "../middleware/auth.js";
import { loginLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { badRequest, unauthorized } from "../lib/errors.js";
import { passwordSchema } from "./users.routes.js";

export const authRouter = Router();

const cookieOptions: CookieOptions = {
  httpOnly: true, // not readable by JavaScript -> safe from XSS token theft
  secure: isProd, // HTTPS only in production
  sameSite: "strict", // not sent on cross-site requests -> CSRF protection
  path: "/",
  maxAge: env.JWT_EXPIRES_IN_HOURS * 60 * 60 * 1000,
};

// Used to make "user not found" take as long as "wrong password" (prevents user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 12);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

authRouter.post("/login", loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) throw unauthorized("Invalid email or password");

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));

  res.cookie(AUTH_COOKIE, signToken(user.id), cookieOptions);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(AUTH_COOKIE, { ...cookieOptions, maxAge: undefined });
  res.status(204).end();
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: passwordSchema,
});

authRouter.post("/change-password", requireAuth, loginLimiter, validate({ body: changePasswordSchema }), async (req, res) => {
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw badRequest("Current password is incorrect");
  }
  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(newPassword, 12) })
    .where(eq(users.id, user.id));
  res.status(204).end();
});
