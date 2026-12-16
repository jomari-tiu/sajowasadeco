import { Router } from "express";
import { asc, count, eq, ilike, or, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "../db/index.js";
import { canWriteMasterData } from "../middleware/auth.js";
import { idParams, validate, type IdParams } from "../middleware/validate.js";
import { notFound } from "../lib/errors.js";
import { likeEscape, paged, paginationSchema, toOffset } from "../lib/pagination.js";

type Config<T extends PgTable & { id: PgColumn }> = {
  table: T;
  label: string;
  createSchema: z.ZodObject;
  searchColumns: PgColumn[];
  orderBy: PgColumn;
};

/**
 * Generic list / get / create / update / delete router for simple master-data tables
 * (categories, locations, suppliers). Reads are open to any logged-in user; writes are admin-only.
 */
export function crudRouter<T extends PgTable & { id: PgColumn }>(cfg: Config<T>) {
  const router = Router();
  const updateSchema = cfg.createSchema.partial();
  const listQuery = paginationSchema.extend({
    search: z.string().trim().max(100).optional(),
    all: z.stringbool().optional(),
  });

  router.get("/", validate({ query: listQuery }), async (_req, res) => {
    const q = res.locals.query as z.infer<typeof listQuery>;
    const where: SQL | undefined = q.search
      ? or(...cfg.searchColumns.map((c) => ilike(c, likeEscape(q.search!))))
      : undefined;

    // ?all=true returns every row (for dropdowns); capped to protect the server.
    const limit = q.all ? 1000 : q.pageSize;
    const offset = q.all ? 0 : toOffset(q);

    const [rows, [total]] = await Promise.all([
      db.select().from(cfg.table as PgTable).where(where).orderBy(asc(cfg.orderBy)).limit(limit).offset(offset),
      db.select({ n: count() }).from(cfg.table as PgTable).where(where),
    ]);
    res.json(paged(rows, total?.n ?? 0, q.all ? { page: 1, pageSize: limit } : q));
  });

  router.get("/:id", validate({ params: idParams }), async (_req, res) => {
    const { id } = res.locals.params as IdParams;
    const [row] = await db.select().from(cfg.table as PgTable).where(eq(cfg.table.id, id)).limit(1);
    if (!row) throw notFound(cfg.label);
    res.json(row);
  });

  router.post("/", canWriteMasterData, validate({ body: cfg.createSchema }), async (req, res) => {
    const [row] = await db.insert(cfg.table).values(req.body).returning();
    res.status(201).json(row);
  });

  router.patch("/:id", canWriteMasterData, validate({ params: idParams, body: updateSchema }), async (req, res) => {
    const { id } = res.locals.params as IdParams;
    const updated = (await db.update(cfg.table).set(req.body).where(eq(cfg.table.id, id)).returning()) as unknown[];
    const row = updated[0];
    if (!row) throw notFound(cfg.label);
    res.json(row);
  });

  router.delete("/:id", canWriteMasterData, validate({ params: idParams }), async (_req, res) => {
    const { id } = res.locals.params as IdParams;
    // FK constraints block deleting records still in use (mapped to 409 by the error handler).
    const deleted = (await db.delete(cfg.table).where(eq(cfg.table.id, id)).returning()) as unknown[];
    const row = deleted[0];
    if (!row) throw notFound(cfg.label);
    res.status(204).end();
  });

  return router;
}
