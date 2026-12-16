import { Router } from "express";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import { categories, items, locations, stockLevels, stockMovements } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { likeEscape } from "../lib/pagination.js";

export const reportsRouter = Router();

reportsRouter.get("/dashboard", async (_req, res) => {
  const qtyExpr = sql<number>`coalesce(sum(${stockLevels.quantity}), 0)::int`;

  const perItem = db
    .select({ itemId: items.id, quantity: qtyExpr.as("quantity") })
    .from(items)
    .leftJoin(stockLevels, eq(stockLevels.itemId, items.id))
    .where(eq(items.isActive, true))
    .groupBy(items.id)
    .as("per_item");

  const [[itemCount], [locationCount], [value], lowStock, [lowStockCount], recent] = await Promise.all([
    db.select({ n: count() }).from(items).where(eq(items.isActive, true)),
    db.select({ n: count() }).from(locations).where(eq(locations.isActive, true)),
    db
      .select({ total: sql<string>`coalesce(sum(${stockLevels.quantity} * ${items.costPrice}), 0)::numeric(14,2)` })
      .from(stockLevels)
      .innerJoin(items, eq(stockLevels.itemId, items.id))
      .where(eq(items.isActive, true)),
    db
      .select({ id: items.id, sku: items.sku, name: items.name, unit: items.unit, reorderLevel: items.reorderLevel, quantity: perItem.quantity })
      .from(perItem)
      .innerJoin(items, eq(items.id, perItem.itemId))
      .where(sql`${perItem.quantity} <= ${items.reorderLevel}`)
      .orderBy(asc(perItem.quantity))
      .limit(8),
    db
      .select({ n: count() })
      .from(perItem)
      .innerJoin(items, eq(items.id, perItem.itemId))
      .where(sql`${perItem.quantity} <= ${items.reorderLevel}`),
    db
      .select({
        id: stockMovements.id,
        createdAt: stockMovements.createdAt,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        itemName: items.name,
        itemUnit: items.unit,
        locationName: locations.name,
      })
      .from(stockMovements)
      .innerJoin(items, eq(stockMovements.itemId, items.id))
      .innerJoin(locations, eq(stockMovements.locationId, locations.id))
      .orderBy(desc(stockMovements.createdAt))
      .limit(8),
  ]);

  res.json({
    totals: {
      items: itemCount?.n ?? 0,
      locations: locationCount?.n ?? 0,
      stockValue: value?.total ?? "0",
      lowStock: lowStockCount?.n ?? 0,
    },
    lowStock,
    recent,
  });
});

const sohQuery = z.object({
  locationId: z.uuid().optional(),
  categoryId: z.uuid().optional(),
  search: z.string().trim().max(100).optional(),
  lowStockOnly: z.stringbool().optional(),
});

/** Stock on hand + valuation, optionally per location. */
reportsRouter.get("/stock-on-hand", validate({ query: sohQuery }), async (_req, res) => {
  const q = res.locals.query as z.infer<typeof sohQuery>;
  const joinOn = q.locationId
    ? and(eq(stockLevels.itemId, items.id), eq(stockLevels.locationId, q.locationId))
    : eq(stockLevels.itemId, items.id);
  const quantity = sql<number>`coalesce(sum(${stockLevels.quantity}), 0)::int`;

  const filters: (SQL | undefined)[] = [
    eq(items.isActive, true),
    q.categoryId ? eq(items.categoryId, q.categoryId) : undefined,
    q.search ? or(ilike(items.name, likeEscape(q.search)), ilike(items.sku, likeEscape(q.search))) : undefined,
  ];

  const rows = await db
    .select({
      id: items.id,
      sku: items.sku,
      name: items.name,
      unit: items.unit,
      categoryName: categories.name,
      reorderLevel: items.reorderLevel,
      costPrice: items.costPrice,
      quantity,
      value: sql<string>`(coalesce(sum(${stockLevels.quantity}), 0) * ${items.costPrice})::numeric(14,2)`,
    })
    .from(items)
    .leftJoin(categories, eq(items.categoryId, categories.id))
    .leftJoin(stockLevels, joinOn)
    .where(and(...filters))
    .groupBy(items.id, categories.name)
    .having(q.lowStockOnly ? sql`coalesce(sum(${stockLevels.quantity}), 0) <= ${items.reorderLevel}` : undefined)
    .orderBy(asc(items.name))
    .limit(5000);

  const totalValue = rows.reduce((s, r) => s + Number(r.value), 0).toFixed(2);
  res.json({ data: rows, totalValue });
});
