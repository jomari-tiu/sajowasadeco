import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, type Tx } from "../db/index.js";
import { items, locations, stockLevels, stockMovements, type MovementType } from "../db/schema.js";
import { badRequest } from "../lib/errors.js";

type Line = { itemId: string; quantity: number };

type Common = {
  userId: string;
  referenceNo?: string | null;
  remarks?: string | null;
  /**
   * Seeder-only: backdate the movement. Never accepted from the API: the route
   * schemas don't include it, so zod strips it from request bodies.
   */
  createdAt?: Date;
};

/**
 * Atomically add `delta` to the stock level. Postgres row-locks the stock_levels row
 * during the upsert, so concurrent requests cannot oversell; the CHECK (quantity >= 0)
 * constraint rejects the whole transaction if stock would go negative.
 */
async function applyDelta(tx: Tx, itemId: string, locationId: string, delta: number) {
  if (delta < 0) {
    // Removing stock: the row must already exist. (An upsert can't be used here because
    // Postgres checks the CHECK constraint against the would-be-inserted negative row.)
    const updated = await tx
      .update(stockLevels)
      .set({ quantity: sql`${stockLevels.quantity} + ${delta}`, updatedAt: new Date() })
      .where(and(eq(stockLevels.itemId, itemId), eq(stockLevels.locationId, locationId)))
      .returning({ quantity: stockLevels.quantity });
    if (updated.length === 0) throw badRequest("Insufficient stock for this operation");
    return;
  }
  await tx
    .insert(stockLevels)
    .values({ itemId, locationId, quantity: delta })
    .onConflictDoUpdate({
      target: [stockLevels.itemId, stockLevels.locationId],
      set: { quantity: sql`${stockLevels.quantity} + ${delta}`, updatedAt: new Date() },
    });
}

async function assertLocationActive(tx: Tx, locationId: string) {
  const [loc] = await tx.select({ isActive: locations.isActive }).from(locations).where(eq(locations.id, locationId));
  if (!loc) throw badRequest("Location not found");
  if (!loc.isActive) throw badRequest("Location is inactive");
}

async function assertItemsActive(tx: Tx, itemIds: string[]) {
  const unique = [...new Set(itemIds)];
  const found = await tx
    .select({ id: items.id })
    .from(items)
    .where(and(inArray(items.id, unique), eq(items.isActive, true)));
  if (found.length !== unique.length) throw badRequest("One or more items are missing or inactive");
}

/** Sort lines by item id so concurrent transactions lock rows in the same order (avoids deadlocks). */
const sorted = (lines: Line[]) => [...lines].sort((a, b) => a.itemId.localeCompare(b.itemId));

async function record(
  tx: Tx,
  rows: {
    itemId: string;
    locationId: string;
    type: MovementType;
    reason: string;
    quantity: number;
    supplierId?: string | null;
    batchId: string;
  }[],
  common: Common,
) {
  for (const r of rows) await applyDelta(tx, r.itemId, r.locationId, r.quantity);
  return tx
    .insert(stockMovements)
    .values(
      rows.map((r) => ({
        ...r,
        userId: common.userId,
        referenceNo: common.referenceNo,
        remarks: common.remarks,
        ...(common.createdAt ? { createdAt: common.createdAt } : {}),
      })),
    )
    .returning();
}

export async function stockIn(
  input: Common & { locationId: string; reason: string; supplierId?: string | null; lines: Line[] },
) {
  return db.transaction(async (tx) => {
    await assertLocationActive(tx, input.locationId);
    await assertItemsActive(tx, input.lines.map((l) => l.itemId));
    const batchId = randomUUID();
    return record(
      tx,
      sorted(input.lines).map((l) => ({
        itemId: l.itemId,
        locationId: input.locationId,
        type: "IN" as const,
        reason: input.reason,
        quantity: l.quantity,
        supplierId: input.supplierId ?? null,
        batchId,
      })),
      input,
    );
  });
}

export async function stockOut(input: Common & { locationId: string; reason: string; lines: Line[] }) {
  return db.transaction(async (tx) => {
    await assertLocationActive(tx, input.locationId);
    await assertItemsActive(tx, input.lines.map((l) => l.itemId));
    const batchId = randomUUID();
    return record(
      tx,
      sorted(input.lines).map((l) => ({
        itemId: l.itemId,
        locationId: input.locationId,
        type: "OUT" as const,
        reason: input.reason,
        quantity: -l.quantity,
        batchId,
      })),
      input,
    );
  });
}

export async function transfer(input: Common & { fromLocationId: string; toLocationId: string; lines: Line[] }) {
  if (input.fromLocationId === input.toLocationId) throw badRequest("Source and destination must be different");
  return db.transaction(async (tx) => {
    await assertLocationActive(tx, input.fromLocationId);
    await assertLocationActive(tx, input.toLocationId);
    await assertItemsActive(tx, input.lines.map((l) => l.itemId));
    const batchId = randomUUID();
    const rows = sorted(input.lines).flatMap((l) => [
      { itemId: l.itemId, locationId: input.fromLocationId, type: "TRANSFER_OUT" as const, reason: "transfer", quantity: -l.quantity, batchId },
      { itemId: l.itemId, locationId: input.toLocationId, type: "TRANSFER_IN" as const, reason: "transfer", quantity: l.quantity, batchId },
    ]);
    return record(tx, rows, input);
  });
}

/** Set the stock to the physically counted quantity; the difference is recorded as an ADJUST movement. */
export async function adjust(
  input: Common & { locationId: string; itemId: string; countedQuantity: number; remarks: string },
) {
  return db.transaction(async (tx) => {
    await assertLocationActive(tx, input.locationId);
    await assertItemsActive(tx, [input.itemId]);

    const [current] = await tx
      .select({ quantity: stockLevels.quantity })
      .from(stockLevels)
      .where(and(eq(stockLevels.itemId, input.itemId), eq(stockLevels.locationId, input.locationId)))
      .for("update");

    const delta = input.countedQuantity - (current?.quantity ?? 0);
    if (delta === 0) throw badRequest("Counted quantity matches the system quantity; nothing to adjust");

    return record(
      tx,
      [{ itemId: input.itemId, locationId: input.locationId, type: "ADJUST", reason: "count", quantity: delta, batchId: randomUUID() }],
      input,
    );
  });
}
