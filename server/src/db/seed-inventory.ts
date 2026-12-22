/**
 * Data seeder: loads categories, locations, suppliers, items and opening stock
 * from ./seed-data.ts, so a fresh deployment starts with data.
 *
 * Usage:
 *   pnpm db:seed:data                    master data + opening stock
 *   pnpm db:seed:data --with-activity    + ~60 days of sample water-station activity (demos only)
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
 * Simulates a water refilling station over the last ACTIVITY_DAYS days, with a fixed random
 * seed so every run produces the same history:
 *   - daily refills that use up cap seals (and some caps and stickers)
 *   - daily sales of containers, pumps, faucets and the odd dispenser
 *   - weekly bottled-water production (empty bottles, bottle caps, labels)
 *   - scheduled filter changes, weekly softener salt, a UV lamp replacement
 *   - cracked / leaking containers
 *   - weekly purchases into the stock room, transfers from the stock room to the station
 *   - a monthly physical count
 */
async function generateActivity() {
  // Deterministic PRNG (mulberry32).
  let seed = 20261222;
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
  const bySku = new Map(all.map((it) => [it.sku, it]));
  const levels = await db.select().from(stockLevels);
  const qty = new Map(levels.map((l) => [`${l.itemId}|${l.locationId}`, l.quantity]));
  const get = (i: string, l: string) => qty.get(`${i}|${l}`) ?? 0;
  const add = (i: string, l: string, d: number) => qty.set(`${i}|${l}`, get(i, l) + d);

  const station = locId.get("Refilling Station") ?? [...locId.values()][0]!;
  const room = locId.get("Stock Room") ?? station;
  const supplierOf = new Map(ITEMS.map((it) => [it.sku, it.supplier ? supId.get(it.supplier) : undefined]));

  let or = 5000;
  let po = 100;
  let count = 0;
  const at = (daysAgo: number, hour: number) => {
    const d = new Date(Date.now() - daysAgo * DAY);
    d.setHours(hour, int(0, 59), int(0, 59), 0);
    return d;
  };

  /** Records a Stock Out of whatever is available (skips lines with no stock). */
  const out = async (
    locationId: string,
    reason: "sale" | "usage" | "damaged",
    wanted: [sku: string, q: number][],
    when: Date,
    extra: { referenceNo?: string; remarks?: string } = {},
  ) => {
    const lines = wanted
      .map(([sku, q]) => ({ it: bySku.get(sku), q }))
      .filter((l): l is { it: (typeof all)[number]; q: number } => !!l.it && l.q > 0)
      .map(({ it, q }) => ({ itemId: it.id, quantity: Math.min(q, get(it.id, locationId)) }))
      .filter((l) => l.quantity > 0);
    if (!lines.length) return;
    await stockOut({ userId: admin!.id, locationId, reason, lines, createdAt: when, ...extra });
    for (const l of lines) add(l.itemId, locationId, -l.quantity);
    count++;
  };

  const resale = ["CT-5G-RND", "CT-5G-SLM", "CT-3G-SLM", "CT-2G-SLM", "DA-PUMP-MAN", "DA-PUMP-USB", "CS-FCT-SLM", "CS-CAP-RND", "DA-STAND"];

  for (let d = ACTIVITY_DAYS; d >= 1; d--) {
    const weekend = new Date(Date.now() - d * DAY).getDay() % 6 === 0;

    // Refills: every refill uses a cap seal; some need a new cap or sticker.
    const round = int(25, 45) + (weekend ? 15 : 0);
    const slim = int(20, 40) + (weekend ? 10 : 0);
    await out(
      station,
      "usage",
      [
        ["CS-SEAL-RND", round],
        ["CS-SEAL-SLM", slim],
        ["CS-CAP-RND", Math.round(round * 0.1)],
        ["CS-CAP-SLM", Math.round(slim * 0.1)],
        ["BL-STK-GAL", Math.round((round + slim) * 0.15)],
      ],
      at(d, 19),
      { remarks: `Used for ${round + slim} refills (${round} round, ${slim} slim)` },
    );

    // Walk-in sales of containers and accessories.
    for (let s = int(1, 4); s > 0; s--) {
      const sku = pick(resale);
      await out(station, "sale", [[sku, sku.startsWith("CS-") ? int(1, 5) : int(1, 2)]], at(d, int(8, 18)), { referenceNo: `OR-${++or}` });
    }
    if (rand() < 0.07) {
      await out(station, "sale", [[rand() < 0.75 ? "DA-DSP-TOP" : "DA-DSP-BTM", 1]], at(d, int(9, 17)), { referenceNo: `OR-${++or}` });
    }

    // Cracked or leaking containers found during washing.
    if (rand() < 0.15) {
      await out(station, "damaged", [[pick(["CT-5G-RND", "CT-5G-SLM"]), 1]], at(d, 15), { remarks: "Cracked / leaking container found during washing" });
    }

    // Bottled water production twice a week.
    if (d % 3 === 0) {
      const b500 = int(48, 96);
      const b1l = int(24, 48);
      await out(
        room,
        "usage",
        [["BL-BTL-500", b500], ["BL-BTL-1L", b1l], ["CS-BCAP-28", b500 + b1l], ["BL-LBL-BTL", b500 + b1l]],
        at(d, 9),
        { remarks: `Bottled water production: ${b500} x 500ml, ${b1l} x 1L` },
      );
    }

    // Maintenance schedule.
    if (d % 14 === 0) await out(room, "usage", [["FT-SED-5M", 1], ["FT-SED-1M", 1]], at(d, 7), { remarks: "Scheduled sediment filter change" });
    if (d % 30 === 0) await out(room, "usage", [["FT-CARB-20", 1]], at(d, 7), { remarks: "Monthly carbon filter change" });
    if (d % 7 === 0) await out(room, "usage", [["FT-SALT-50", 1]], at(d, 7), { remarks: "Softener regeneration" });
    if (d === 38) await out(room, "usage", [["FT-UV-LAMP", 1]], at(d, 7), { remarks: "UV indicator off; lamp replaced" });
    if (d % 10 === 0) await out(station, "usage", [["CL-SANI-1G", 1], ["CL-DISH-1L", 1]], at(d, 7), { remarks: "Container washing and sanitation" });
    if (d % 15 === 0) await out(station, "usage", [["CL-GLOVE", 1], ["CL-HNET", 1]], at(d, 7), { remarks: "Staff hygiene supplies" });

    // Move supplies from the stock room to the station when the station runs low.
    if (d % 3 === 0) {
      const lines = all
        .filter((it) => get(it.id, station) > 0 || ITEMS.find((x) => x.sku === it.sku)?.stock["Refilling Station"])
        .filter((it) => get(it.id, station) < it.reorderLevel && get(it.id, room) > 0)
        .map((it) => ({ itemId: it.id, quantity: Math.min(it.reorderLevel * 2 - get(it.id, station), get(it.id, room)) }))
        .filter((l) => l.quantity > 0);
      if (lines.length) {
        await transfer({ userId: admin!.id, fromLocationId: room, toLocationId: station, remarks: "Restock station from stock room", lines, createdAt: at(d, 8) });
        for (const l of lines) {
          add(l.itemId, room, -l.quantity);
          add(l.itemId, station, l.quantity);
        }
        count++;
      }
    }

    // Weekly purchases into the stock room. Some items are skipped and nothing is bought in the
    // last two weeks, so a realistic handful end up low for the dashboard alerts.
    if (d % 7 === 0 && d > 14) {
      const total = (id: string) => get(id, room) + get(id, station);
      const toBuy = all.filter((it, idx) => idx % 5 !== 4 && total(it.id) <= it.reorderLevel * 1.5 && rand() < 0.85);
      const bySupplier = new Map<string | undefined, typeof toBuy>();
      for (const it of toBuy) {
        const key = supplierOf.get(it.sku);
        bySupplier.set(key, [...(bySupplier.get(key) ?? []), it]);
      }
      for (const [supplierId, list] of bySupplier) {
        const lines = list.map((it) => ({ itemId: it.id, quantity: Math.max(it.reorderLevel * 3, 2) }));
        await stockIn({ userId: admin!.id, locationId: room, reason: "purchase", supplierId: supplierId ?? null, referenceNo: `PO-${++po}`, lines, createdAt: at(d, 10) });
        for (const l of lines) add(l.itemId, room, l.quantity);
        count++;
      }
    }
  }

  // Monthly physical count at the station: a few cap seals unaccounted for.
  const seal = bySku.get("CS-SEAL-RND");
  if (seal && get(seal.id, station) > 50) {
    await adjust({ userId: admin!.id, locationId: station, itemId: seal.id, countedQuantity: get(seal.id, station) - 35, remarks: "Monthly physical count: seals damaged during heat shrinking", createdAt: at(2, 18) });
    count++;
  }

  console.log(`Sample activity: ${count} transactions over the last ${ACTIVITY_DAYS} days.`);
}
