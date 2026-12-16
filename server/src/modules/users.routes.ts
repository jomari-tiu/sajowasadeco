import { Router } from "express";
import bcrypt from "bcryptjs";
import { asc, count, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { requireRole } from "../middleware/auth.js";
import { idParams, validate, type IdParams } from "../middleware/validate.js";
import { badRequest, notFound } from "../lib/errors.js";
import { likeEscape, paged, paginationSchema, toOffset } from "../lib/pagination.js";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[a-z]/, "Password needs a lowercase letter")
  .regex(/[A-Z]/, "Password needs an uppercase letter")
  .regex(/[0-9]/, "Password needs a number");

const publicColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  isActive: users.isActive,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

/**
 * Roles an admin may assign from the Users screen. The administrator account
 * itself is created only by the seeder (`pnpm db:seed`).
 */
export const ASSIGNABLE_ROLES = ["staff", "viewer"] as const;
const assignableRole = z.enum(ASSIGNABLE_ROLES, { message: "Role must be Staff or Viewer" });

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(255),
  role: assignableRole,
  password: passwordSchema,
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: assignableRole.optional(),
  isActive: z.boolean().optional(),
  password: passwordSchema.optional(),
});

const listQuery = paginationSchema.extend({ search: z.string().trim().max(100).optional() });

export const usersRouter = Router();
usersRouter.use(requireRole("admin"));

usersRouter.get("/", validate({ query: listQuery }), async (_req, res) => {
  const q = res.locals.query as z.infer<typeof listQuery>;
  const where = q.search
    ? or(ilike(users.name, likeEscape(q.search)), ilike(users.email, likeEscape(q.search)))
    : undefined;
  const [rows, [total]] = await Promise.all([
    db.select(publicColumns).from(users).where(where).orderBy(asc(users.name)).limit(q.pageSize).offset(toOffset(q)),
    db.select({ n: count() }).from(users).where(where),
  ]);
  res.json(paged(rows, total?.n ?? 0, q));
});

usersRouter.post("/", validate({ body: createSchema }), async (req, res) => {
  const { password, ...data } = req.body as z.infer<typeof createSchema>;
  const [row] = await db
    .insert(users)
    .values({ ...data, passwordHash: await bcrypt.hash(password, 12) })
    .returning(publicColumns);
  res.status(201).json(row);
});

usersRouter.patch("/:id", validate({ params: idParams, body: updateSchema }), async (req, res) => {
  const { id } = res.locals.params as IdParams;
  const { password, ...data } = req.body as z.infer<typeof updateSchema>;

  const [target] = await db.select({ role: users.role }).from(users).where(eq(users.id, id)).limit(1);
  if (!target) throw notFound("User");

  // Administrator accounts can't be demoted or disabled from the UI (prevents lock-out).
  // Their name and password can still be changed.
  if (target.role === "admin" && (data.role !== undefined || data.isActive === false)) {
    throw badRequest("The administrator account cannot be demoted or deactivated");
  }

  const [row] = await db
    .update(users)
    .set({ ...data, ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) })
    .where(eq(users.id, id))
    .returning(publicColumns);
  if (!row) throw notFound("User");
  res.json(row);
});
