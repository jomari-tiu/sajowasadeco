import { Router } from "express";
import { and, asc, count, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import { categories, items, locations, stockLevels } from "../db/schema.js";
import { canWriteMasterData } from "../middleware/auth.js";
import { idParams, optionalText, validate, type IdParams } from "../middleware/validate.js";
import { notFound } from "../lib/errors.js";
import { likeEscape, paged, paginationSchema, toOffset } from "../lib/pagination.js";

const money = z.coerce
  .number()
  .min(0)
  .max(9_999_999_999)
  .transform((n) => n.toFixed(2));

const createSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(1)
    .max(64)
    .regex(/^[A-Z0-9._-]+$/, "SKU may only contain letters, numbers, dot, dash and underscore"),
  name: z.string().trim().min(1).max(200),
  description: optionalText(2000),
  categoryId: z.uuid().nullish().transform((v) => v ?? null),
  unit: z.string().trim().min(1).max(20).default("pcs"),
  costPrice: money.default("0.00"),
  sellingPrice: money.default("0.00"),
  reorderLevel: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  isActive: z.boolean().default(true),
});

const listQuery = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  categoryId: z.uuid().optional(),
  includeInactive: z.stringbool().optional(),
  all: z.stringbool().optional(),
});

/** Total on-hand across all locations, as a SQL expression. */
const totalQty = sql<number>`coalesce((select sum(${stockLevels.quantity}) from ${stockLevels} where ${stockLevels.itemId} = ${items.id}), 0)::int`;

export const itemsRouter = Router();

itemsRouter.get("/", validate({ query: listQuery }), async (_req, res) => {
  const q = res.locals.query as z.infer<typeof listQuery>;
  const filters: (SQL | undefined)[] = [
    q.search ? or(ilike(items.name, likeEscape(q.search)), ilike(items.sku, likeEscape(q.search))) : undefined,
    q.categoryId ? eq(items.categoryId, q.categoryId) : undefined,
    q.includeInactive ? undefined : eq(items.isActive, true),
  ];
  const where = and(...filters);
  const limit = q.all ? 1000 : q.pageSize;
  const offset = q.all ? 0 : toOffset(q);

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: items.id,
        sku: items.sku,
        name: items.name,
        unit: items.unit,
        costPrice: items.costPrice,
        sellingPrice: items.sellingPrice,
        reorderLevel: items.reorderLevel,
        isActive: items.isActive,
        categoryId: items.categoryId,
        categoryName: categories.name,
        quantity: totalQty,
      })
      .from(items)
      .leftJoin(categories, eq(items.categoryId, categories.id))
      .where(where)
      .orderBy(asc(items.name))
      .limit(limit)
      .offset(offset),
    db.select({ n: count() }).from(items).where(where),
  ]);
  res.json(paged(rows, total?.n ?? 0, q.all ? { page: 1, pageSize: limit } : q));
});

itemsRouter.get("/:id", validate({ params: idParams }), async (_req, res) => {
  const { id } = res.locals.params as IdParams;
  const [item] = await db
    .select({ item: items, categoryName: categories.name })
    .from(items)
    .leftJoin(categories, eq(items.categoryId, categories.id))
    .where(eq(items.id, id))
    .limit(1);
  if (!item) throw notFound("Item");

  const stock = await db
    .select({ locationId: locations.id, locationName: locations.name, quantity: stockLevels.quantity })
    .from(stockLevels)
    .innerJoin(locations, eq(stockLevels.locationId, locations.id))
    .where(eq(stockLevels.itemId, id))
    .orderBy(asc(locations.name));

  res.json({ ...item.item, categoryName: item.categoryName, stock, quantity: stock.reduce((s, r) => s + r.quantity, 0) });
});

itemsRouter.post("/", canWriteMasterData, validate({ body: createSchema }), async (req, res) => {
  const [row] = await db.insert(items).values(req.body).returning();
  res.status(201).json(row);
});

itemsRouter.patch("/:id", canWriteMasterData, validate({ params: idParams, body: createSchema.partial() }), async (req, res) => {
  const { id } = res.locals.params as IdParams;
  const [row] = await db.update(items).set(req.body).where(eq(items.id, id)).returning();
  if (!row) throw notFound("Item");
  res.json(row);
});

// No hard delete: items with history must be kept for audit. Deactivate instead.
itemsRouter.delete("/:id", canWriteMasterData, validate({ params: idParams }), async (_req, res) => {
  const { id } = res.locals.params as IdParams;
  const [row] = await db.update(items).set({ isActive: false }).where(eq(items.id, id)).returning({ id: items.id });
  if (!row) throw notFound("Item");
  res.status(204).end();
});
