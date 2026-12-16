import { Router } from "express";
import { and, count, desc, eq, gte, lt, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "../db/index.js";
import { items, locations, movementTypeEnum, stockMovements, suppliers, users } from "../db/schema.js";
import { canRecordMovements, requireRole } from "../middleware/auth.js";
import { optionalText, validate } from "../middleware/validate.js";
import { paged, paginationSchema, toOffset } from "../lib/pagination.js";
import * as svc from "./movements.service.js";

export const IN_REASONS = ["purchase", "return", "opening", "other"] as const;
export const OUT_REASONS = ["sale", "usage", "damaged", "expired", "other"] as const;

const qty = z.coerce.number().int().positive().max(1_000_000_000);
const lines = <T extends z.ZodRawShape>(extra: T) =>
  z
    .array(z.object({ itemId: z.uuid(), quantity: qty, ...extra }))
    .min(1, "Add at least one item")
    .max(200);

const common = {
  referenceNo: optionalText(80),
  remarks: optionalText(1000),
};

const inSchema = z.object({
  ...common,
  locationId: z.uuid(),
  reason: z.enum(IN_REASONS),
  supplierId: z.uuid().nullish(),
  lines: lines({}),
});

const outSchema = z.object({ ...common, locationId: z.uuid(), reason: z.enum(OUT_REASONS), lines: lines({}) });

const transferSchema = z.object({ ...common, fromLocationId: z.uuid(), toLocationId: z.uuid(), lines: lines({}) });

const adjustSchema = z.object({
  ...common,
  locationId: z.uuid(),
  itemId: z.uuid(),
  countedQuantity: z.coerce.number().int().min(0).max(1_000_000_000),
  remarks: z.string().trim().min(3, "Please give a reason for the adjustment").max(1000),
});

const listQuery = paginationSchema.extend({
  itemId: z.uuid().optional(),
  locationId: z.uuid().optional(),
  type: z.enum(movementTypeEnum.enumValues).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const movementsRouter = Router();

movementsRouter.get("/", validate({ query: listQuery }), async (_req, res) => {
  const q = res.locals.query as z.infer<typeof listQuery>;
  const to = q.to ? new Date(q.to.getTime() + 24 * 60 * 60 * 1000) : undefined; // inclusive end date
  const filters: (SQL | undefined)[] = [
    q.itemId ? eq(stockMovements.itemId, q.itemId) : undefined,
    q.locationId ? eq(stockMovements.locationId, q.locationId) : undefined,
    q.type ? eq(stockMovements.type, q.type) : undefined,
    q.from ? gte(stockMovements.createdAt, q.from) : undefined,
    to ? lt(stockMovements.createdAt, to) : undefined,
  ];
  const where = and(...filters);
  const u = alias(users, "u");

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: stockMovements.id,
        createdAt: stockMovements.createdAt,
        type: stockMovements.type,
        reason: stockMovements.reason,
        quantity: stockMovements.quantity,
        referenceNo: stockMovements.referenceNo,
        remarks: stockMovements.remarks,
        batchId: stockMovements.batchId,
        itemId: items.id,
        itemSku: items.sku,
        itemName: items.name,
        itemUnit: items.unit,
        locationName: locations.name,
        supplierName: suppliers.name,
        userName: u.name,
      })
      .from(stockMovements)
      .innerJoin(items, eq(stockMovements.itemId, items.id))
      .innerJoin(locations, eq(stockMovements.locationId, locations.id))
      .innerJoin(u, eq(stockMovements.userId, u.id))
      .leftJoin(suppliers, eq(stockMovements.supplierId, suppliers.id))
      .where(where)
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(q.pageSize)
      .offset(toOffset(q)),
    db.select({ n: count() }).from(stockMovements).where(where),
  ]);
  res.json(paged(rows, total?.n ?? 0, q));
});

movementsRouter.post("/in", canRecordMovements, validate({ body: inSchema }), async (req, res) => {
  const rows = await svc.stockIn({ ...req.body, userId: req.user!.id });
  res.status(201).json({ count: rows.length, batchId: rows[0]?.batchId });
});

movementsRouter.post("/out", canRecordMovements, validate({ body: outSchema }), async (req, res) => {
  const rows = await svc.stockOut({ ...req.body, userId: req.user!.id });
  res.status(201).json({ count: rows.length, batchId: rows[0]?.batchId });
});

movementsRouter.post("/transfer", canRecordMovements, validate({ body: transferSchema }), async (req, res) => {
  const rows = await svc.transfer({ ...req.body, userId: req.user!.id });
  res.status(201).json({ count: rows.length, batchId: rows[0]?.batchId });
});

// Adjustments change stock without a physical movement, so only admins may do them.
movementsRouter.post("/adjust", requireRole("admin"), validate({ body: adjustSchema }), async (req, res) => {
  const rows = await svc.adjust({ ...req.body, userId: req.user!.id });
  res.status(201).json({ count: rows.length, delta: rows[0]?.quantity });
});
