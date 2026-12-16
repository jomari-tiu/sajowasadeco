/**
 * Data seeder: loads categories, locations, suppliers, items and opening stock
 * from ./seed-data.ts, so a fresh deployment starts with data.
 *
 * Usage:
 *   pnpm db:seed:data                    master data + opening stock
 *   pnpm db:seed:data --with-activity    + ~60 days of sample sales/restocks/transfers (demos only)
 *
 * Safe to run on every deploy:
 *   - records are matched by name (SKU for items); only missing ones are inserted
 *   - opening stock is recorded only for items created in this run (never doubled)
 *   - sample activity runs only on a database with no outgoing stock yet
 *
 * Requires the admin account (`pnpm db:seed`), who is recorded as the author of seeded movements.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, pool } from "./index.js";
import { categories, items, locations, stockLevels, stockMovements, suppliers, users } from "./schema.js";
import { adjust, stockIn, stockOut, transfer } from "../modules/movements.service.js";
import { CATEGORIES, ITEMS, LOCATIONS, SUPPLIERS } from "./seed-data.js";

const withActivity = process.argv.includes("--with-activity");
const ACTIVITY_DAYS = 60;
const DAY = 24 * 60 * 60 * 1000;

const [admin] = await db.select().from(users).where(eq(users.role, "admin")).limit(1);
if (!admin) {
  console.error("No admin account found. Run `pnpm db:seed` first.");
  process.exit(1);
}

/* ---------- validate the data file before touching the DB ---------- */
const problems: string[] = [];
const catNames = new Set(CATEGORIES.map((c) => c.name));
const locNames = new Set(LOCATIONS.map((l) => l.name));
const supNames = new Set(SUPPLIERS.map((s) => s.name));
const skus = new Set<string>();
for (const it of ITEMS) {
  if (skus.has(it.sku)) problems.push(`Duplicate SKU ${it.sku}`);
  skus.add(it.sku);
  if (!catNames.has(it.category)) problems.push(`${it.sku}: unknown category "${it.category}"`);
  if (it.supplier && !supNames.has(it.supplier)) problems.push(`${it.sku}: unknown supplier "${it.supplier}"`);
  for (const [loc, q] of Object.entries(it.stock)) {
    if (!locNames.has(loc)) problems.push(`${it.sku}: unknown location "${loc}"`);
    if (!Number.isInteger(q) || q < 0) problems.push(`${it.sku}: invalid quantity ${q} at ${loc}`);
  }
}
if (problems.length) {
  console.error("seed-data.ts has errors:\n  - " + problems.join("\n  - "));
  process.exit(1);
}

/* ---------- master data (insert missing, keep existing) ---------- */
const insertedCats = await db.insert(categories).values(CATEGORIES).onConflictDoNothing({ target: categories.name }).returning();
const insertedLocs = await db.insert(locations).values(LOCATIONS).onConflictDoNothing({ target: locations.name }).returning();
const insertedSups = await db.insert(suppliers).values(SUPPLIERS).onConflictDoNothing({ target: suppliers.name }).returning();

const catId = new Map((await db.select().from(categories)).map((c) => [c.name, c.id]));
const locId = new Map((await db.select().from(locations)).map((l) => [l.name, l.id]));
const supId = new Map((await db.select().from(suppliers)).map((s) => [s.name, s.id]));

/* ---------- items ---------- */
const existingSkus = new Set(
  (await db.select({ sku: items.sku }).from(items).where(inArray(items.sku, [...skus]))).map((r) => r.sku),
);
const newItems = ITEMS.filter((it) => !existingSkus.has(it.sku));
const created = newItems.length
  ? await db
      .insert(items)
      .values(
        newItems.map((it) => ({
          sku: it.sku,
          name: it.name,
          description: it.description ?? null,
          categoryId: catId.get(it.category)!,
          unit: it.unit,
          costPrice: it.cost.toFixed(2),
          sellingPrice: it.price.toFixed(2),
          reorderLevel: it.reorderLevel,
        })),
      )
      .returning()
  : [];
const itemId = new Map(created.map((r) => [r.sku, r.id]));

/* ---------- opening stock for newly created items, one Stock In per location ---------- */
const openingDate = withActivity ? new Date(Date.now() - (ACTIVITY_DAYS + 1) * DAY) : undefined;
let openingLines = 0;
for (const loc of LOCATIONS) {
  const lines = newItems
    .filter((it) => (it.stock[loc.name] ?? 0) > 0)
    .map((it) => ({ itemId: itemId.get(it.sku)!, quantity: it.stock[loc.name]! }));
  if (!lines.length) continue;
  await stockIn({
    userId: admin.id,
    locationId: locId.get(loc.name)!,
    reason: "opening",
    referenceNo: "OPENING",
    remarks: "Opening balance",
    lines,
    createdAt: openingDate,
  });
  openingLines += lines.length;
}

console.log(
  `Categories +${insertedCats.length}, locations +${insertedLocs.length}, suppliers +${insertedSups.length}, ` +
    `items +${created.length} (${existingSkus.size} already existed), opening stock lines ${openingLines}`,
);

/* ---------- optional sample activity ---------- */
if (withActivity) {
  const [anyOut] = await db.select({ id: stockMovements.id }).from(stockMovements).where(eq(stockMovements.type, "OUT")).limit(1);
  if (anyOut) {
    console.log("Sample activity skipped: this database already has outgoing stock.");
  } else {
    // Opening balances must come before the simulated history.
    await db
      .update(stockMovements)
      .set({ createdAt: new Date(Date.now() - (ACTIVITY_DAYS + 1) * DAY) })
      .where(and(eq(stockMovements.reason, "opening"), eq(stockMovements.referenceNo, "OPENING")));
    await generateActivity();
  }
}

await pool.end();

/**
 * Simulates normal operations over the last ACTIVITY_DAYS days, with a fixed random seed
 * so every run produces the same history: daily sales, weekly restocks, transfers to the
 * branch, the odd damaged item and a physical count adjustment.
 */
async function generateActivity() {
  // Deterministic PRNG (mulberry32).
  let seed = 20261216;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)]!;

  const all = await db.select().from(items).where(eq(items.isActive, true));
  const levels = await db.select().from(stockLevels);
  const qty = new Map(levels.map((l) => [`${l.itemId}|${l.locationId}`, l.quantity]));
  const get = (i: string, l: string) => qty.get(`${i}|${l}`) ?? 0;
  const add = (i: string, l: string, d: number) => qty.set(`${i}|${l}`, get(i, l) + d);

  const wh = locId.get("Main Warehouse") ?? [...locId.values()][0]!;
  const branch = locId.get("Branch Store");
  const outlets = [...locId.values()];
  const supplierOf = new Map(ITEMS.map((it) => [it.sku, it.supplier ? supId.get(it.supplier) : undefined]));

  let inv = 1000;
  let po = 100;
  let count = 0;
  const at = (daysAgo: number, hour: number) => {
    const d = new Date(Date.now() - daysAgo * DAY);
    d.setHours(hour, int(0, 59), int(0, 59), 0);
    return d;
  };

  for (let d = ACTIVITY_DAYS; d >= 1; d--) {
    // Daily sales at random outlets.
    for (let s = int(3, 7); s > 0; s--) {
      const loc = pick(outlets);
      const it = pick(all);
      const q = Number(it.costPrice) >= 1000 ? int(1, 2) : int(1, 8);
      if (get(it.id, loc) < q) continue;
      await stockOut({
        userId: admin!.id,
        locationId: loc,
        reason: "sale",
        referenceNo: `INV-${++inv}`,
        lines: [{ itemId: it.id, quantity: q }],
        createdAt: at(d, int(9, 18)),
      });
      add(it.id, loc, -q);
      count++;
    }

    // Occasional damaged item.
    if (rand() < 0.08) {
      const it = pick(all);
      if (get(it.id, wh) > 0) {
        await stockOut({ userId: admin!.id, locationId: wh, reason: "damaged", remarks: "Damaged during handling", lines: [{ itemId: it.id, quantity: 1 }], createdAt: at(d, 16) });
        add(it.id, wh, -1);
        count++;
      }
    }

    // Weekly restock at the warehouse. Some items are never reordered and nothing is reordered
    // in the last two weeks, so a realistic handful end up low for the dashboard alerts.
    if (d % 7 === 0 && d > 14) {
      const toBuy = all.filter((it, idx) => idx % 4 !== 3 && get(it.id, wh) < it.reorderLevel * 1.5 && rand() < 0.75);
      const bySupplier = new Map<string | undefined, typeof toBuy>();
      for (const it of toBuy) {
        const key = supplierOf.get(it.sku);
        bySupplier.set(key, [...(bySupplier.get(key) ?? []), it]);
      }
      for (const [supplierId, list] of bySupplier) {
        const lines = list.map((it) => ({ itemId: it.id, quantity: Math.max(it.reorderLevel * 3, 10) }));
        await stockIn({ userId: admin!.id, locationId: wh, reason: "purchase", supplierId: supplierId ?? null, referenceNo: `PO-${++po}`, lines, createdAt: at(d, 10) });
        for (const l of lines) add(l.itemId, wh, l.quantity);
        count++;
      }
    }

    // Replenish the branch from the warehouse every 5 days.
    if (branch && d % 5 === 0) {
      const lines = all
        .filter((it) => get(it.id, branch) < Math.ceil(it.reorderLevel / 3) && get(it.id, wh) > it.reorderLevel)
        .slice(0, 6)
        .map((it) => ({ itemId: it.id, quantity: Math.min(Math.ceil(it.reorderLevel / 2), get(it.id, wh) - it.reorderLevel) }))
        .filter((l) => l.quantity > 0);
      if (lines.length) {
        await transfer({ userId: admin!.id, fromLocationId: wh, toLocationId: branch, remarks: "Branch replenishment", lines, createdAt: at(d, 8) });
        for (const l of lines) {
          add(l.itemId, wh, -l.quantity);
          add(l.itemId, branch, l.quantity);
        }
        count++;
      }
    }
  }

  // A physical count that found one unit missing.
  const counted = all.find((it) => get(it.id, wh) > 5);
  if (counted) {
    await adjust({ userId: admin!.id, locationId: wh, itemId: counted.id, countedQuantity: get(counted.id, wh) - 1, remarks: "Monthly physical count", createdAt: at(2, 17) });
    count++;
  }

  console.log(`Sample activity: ${count} transactions over the last ${ACTIVITY_DAYS} days.`);
}
