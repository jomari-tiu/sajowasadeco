import { z } from "zod";
import { categories, locations, suppliers } from "../db/schema.js";
import { optionalText } from "../middleware/validate.js";
import { crudRouter } from "./crud.js";

export const categoriesRouter = crudRouter({
  table: categories,
  label: "Category",
  createSchema: z.object({
    name: z.string().trim().min(1).max(120),
    description: optionalText(1000),
  }),
  searchColumns: [categories.name],
  orderBy: categories.name,
});

export const locationsRouter = crudRouter({
  table: locations,
  label: "Location",
  createSchema: z.object({
    name: z.string().trim().min(1).max(120),
    address: optionalText(500),
    isActive: z.boolean().default(true),
  }),
  searchColumns: [locations.name, locations.address],
  orderBy: locations.name,
});

export const suppliersRouter = crudRouter({
  table: suppliers,
  label: "Supplier",
  createSchema: z.object({
    name: z.string().trim().min(1).max(160),
    contactPerson: optionalText(120),
    email: z.union([z.literal(""), z.email().max(255)]).nullish().transform((v) => v || null),
    phone: optionalText(50),
    address: optionalText(500),
  }),
  searchColumns: [suppliers.name, suppliers.contactPerson, suppliers.email],
  orderBy: suppliers.name,
});
