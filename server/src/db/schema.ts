import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["admin", "staff", "viewer"]);

/**
 * IN           - goods received (purchase, customer return)
 * OUT          - goods released (sale, internal use, damaged, expired)
 * ADJUST       - correction after a physical count (+/-)
 * TRANSFER_IN  - received from another location
 * TRANSFER_OUT - sent to another location
 */
export const movementTypeEnum = pgEnum("movement_type", [
  "IN",
  "OUT",
  "ADJUST",
  "TRANSFER_IN",
  "TRANSFER_OUT",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("staff"),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull().unique(),
  description: text("description"),
  ...timestamps,
});

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull().unique(),
  address: text("address"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const suppliers = pgTable("suppliers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 160 }).notNull().unique(),
  contactPerson: varchar("contact_person", { length: 120 }),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  address: text("address"),
  ...timestamps,
});

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: varchar("sku", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 200 }).notNull(),
    description: text("description"),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    unit: varchar("unit", { length: 20 }).notNull().default("pcs"),
    costPrice: numeric("cost_price", { precision: 12, scale: 2 }).notNull().default("0"),
    sellingPrice: numeric("selling_price", { precision: 12, scale: 2 }).notNull().default("0"),
    reorderLevel: integer("reorder_level").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [index("items_name_idx").on(t.name), index("items_category_idx").on(t.categoryId)],
);

/**
 * Current quantity per item per location.
 * Always updated in the same DB transaction as a stock_movements insert,
 * and the CHECK constraint makes negative stock impossible.
 */
export const stockLevels = pgTable(
  "stock_levels",
  {
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "restrict" }),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.itemId, t.locationId] }),
    check("stock_levels_quantity_non_negative", sql`${t.quantity} >= 0`),
  ],
);

/** Append-only ledger: every change in stock is recorded here. Never updated or deleted. */
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "restrict" }),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "restrict" }),
    type: movementTypeEnum("type").notNull(),
    reason: varchar("reason", { length: 40 }).notNull(),
    /** Signed: positive adds stock, negative removes stock. */
    quantity: integer("quantity").notNull(),
    /** Not used yet (unit cost was removed from Stock In). Kept so it can return without a migration. */
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
    referenceNo: varchar("reference_no", { length: 80 }),
    remarks: text("remarks"),
    supplierId: uuid("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    /** Links the OUT and IN halves of a transfer, or all lines of one transaction. */
    batchId: uuid("batch_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("movements_item_idx").on(t.itemId),
    index("movements_location_idx").on(t.locationId),
    index("movements_created_idx").on(t.createdAt),
    index("movements_batch_idx").on(t.batchId),
    check("stock_movements_quantity_non_zero", sql`${t.quantity} <> 0`),
  ],
);

export type Role = (typeof roleEnum.enumValues)[number];
export type MovementType = (typeof movementTypeEnum.enumValues)[number];
