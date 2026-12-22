/**
 * Starter data loaded by `pnpm db:seed:data`, tailored for a purified / mineral water
 * refilling station.
 *
 * ✏️  Replace these with Sajowasedeco's real categories, locations, suppliers and products
 *     after the workflow walk-through. Items reference categories / suppliers by NAME, and
 *     opening stock by LOCATION NAME, so you only edit plain text here.
 *
 * Notes on the model:
 *   - Water itself is produced on demand and is not tracked as stock. What IS tracked are the
 *     physical goods: containers, caps, seals, labels, bottles, filters, salt, sanitation
 *     supplies and dispensers/accessories for resale.
 *   - Consumables used per refill (cap seals, caps, stickers) are tracked in pieces so daily
 *     usage can be recorded exactly. Internal-use items have a selling price of 0.
 *
 * Re-running the seeder is safe: records are matched by name (or SKU for items) and
 * only missing ones are added. Opening stock is applied only when an item is first created.
 */

export type SeedCategory = { name: string; description?: string };
export type SeedLocation = { name: string; address?: string };
export type SeedSupplier = { name: string; contactPerson?: string; email?: string; phone?: string; address?: string };
export type SeedItem = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  cost: number;
  price: number;
  reorderLevel: number;
  supplier?: string;
  /** Opening quantity per location name. */
  stock: Record<string, number>;
  description?: string;
};

export const CATEGORIES: SeedCategory[] = [
  { name: "Containers", description: "5-gallon round and slim containers, smaller gallons" },
  { name: "Caps & Seals", description: "Container caps, faucets, cap seals / shrink seals, bottle caps" },
  { name: "Bottles & Labels", description: "Empty PET bottles for bottled water, brand stickers and labels" },
  { name: "Filters & Treatment", description: "Sediment and carbon filters, RO membrane, UV lamp, softener salt and resin" },
  { name: "Cleaning & Sanitation", description: "Container sanitizer, brushes, gloves, hairnets and cleaning supplies" },
  { name: "Dispensers & Accessories", description: "Water dispensers, pumps and stands for resale" },
];

export const LOCATIONS: SeedLocation[] = [
  { name: "Refilling Station", address: "Station address (edit me)" },
  { name: "Stock Room", address: "Storage area for supplies and spare containers (edit me)" },
];

export const SUPPLIERS: SeedSupplier[] = [
  { name: "AquaPure Equipment Supply", contactPerson: "Sales Desk", email: "sales@aquapure.example", phone: "0917 200 0001" },
  { name: "PolyCon Containers Mfg.", contactPerson: "Orders", email: "orders@polycon.example", phone: "0917 200 0002" },
  { name: "SealTech Packaging", contactPerson: "Account Manager", email: "orders@sealtech.example", phone: "0917 200 0003" },
  { name: "SaltMaster Trading", contactPerson: "Counter Sales", email: "sales@saltmaster.example", phone: "0917 200 0004" },
  { name: "CleanPro Supply", contactPerson: "Sales", email: "hello@cleanpro.example", phone: "0917 200 0005" },
  { name: "CoolFlow Appliances", contactPerson: "Dealer Desk", email: "dealers@coolflow.example", phone: "0917 200 0006" },
];

const ST = "Refilling Station";
const RM = "Stock Room";

export const ITEMS: SeedItem[] = [
  // Containers (sold to new customers, also used as station stock)
  { sku: "CT-5G-RND", name: "5-Gallon Round Container (PC)", category: "Containers", unit: "pcs", cost: 230, price: 300, reorderLevel: 20, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 25, [RM]: 50 } },
  { sku: "CT-5G-SLM", name: "5-Gallon Slim Container with Faucet", category: "Containers", unit: "pcs", cost: 220, price: 280, reorderLevel: 20, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 20, [RM]: 45 } },
  { sku: "CT-3G-SLM", name: "3-Gallon Slim Container with Faucet", category: "Containers", unit: "pcs", cost: 170, price: 220, reorderLevel: 8, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 6, [RM]: 18 } },
  { sku: "CT-2G-SLM", name: "2.5-Gallon Slim Container", category: "Containers", unit: "pcs", cost: 140, price: 180, reorderLevel: 8, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 5, [RM]: 15 } },

  // Caps & Seals (consumed with every refill)
  { sku: "CS-SEAL-RND", name: "Cap Seal / Shrink Seal - Round", category: "Caps & Seals", unit: "pcs", cost: 0.35, price: 0, reorderLevel: 1000, supplier: "SealTech Packaging", stock: { [ST]: 1500, [RM]: 4000 }, description: "One per round container refill" },
  { sku: "CS-SEAL-SLM", name: "Cap Seal / Shrink Seal - Slim", category: "Caps & Seals", unit: "pcs", cost: 0.35, price: 0, reorderLevel: 1000, supplier: "SealTech Packaging", stock: { [ST]: 1200, [RM]: 3500 }, description: "One per slim container refill" },
  { sku: "CS-CAP-RND", name: "Non-spill Cap - Round Container", category: "Caps & Seals", unit: "pcs", cost: 6, price: 10, reorderLevel: 200, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 300, [RM]: 700 } },
  { sku: "CS-CAP-SLM", name: "Cap - Slim Container", category: "Caps & Seals", unit: "pcs", cost: 5, price: 10, reorderLevel: 200, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 250, [RM]: 600 } },
  { sku: "CS-FCT-SLM", name: "Replacement Faucet - Slim Container", category: "Caps & Seals", unit: "pcs", cost: 18, price: 35, reorderLevel: 30, supplier: "PolyCon Containers Mfg.", stock: { [ST]: 25, [RM]: 60 } },
  { sku: "CS-BCAP-28", name: "Bottle Cap 28mm (PET bottles)", category: "Caps & Seals", unit: "pcs", cost: 0.5, price: 0, reorderLevel: 500, supplier: "SealTech Packaging", stock: { [RM]: 2500 } },

  // Bottles & Labels
  { sku: "BL-BTL-500", name: "Empty PET Bottle 500ml", category: "Bottles & Labels", unit: "pcs", cost: 3.5, price: 0, reorderLevel: 300, supplier: "SealTech Packaging", stock: { [RM]: 1200 } },
  { sku: "BL-BTL-1L", name: "Empty PET Bottle 1L", category: "Bottles & Labels", unit: "pcs", cost: 5, price: 0, reorderLevel: 200, supplier: "SealTech Packaging", stock: { [RM]: 600 } },
  { sku: "BL-STK-GAL", name: "Brand Sticker - Gallon", category: "Bottles & Labels", unit: "pcs", cost: 1.5, price: 0, reorderLevel: 500, supplier: "SealTech Packaging", stock: { [ST]: 600, [RM]: 1500 } },
  { sku: "BL-LBL-BTL", name: "Bottle Label - 500ml / 1L", category: "Bottles & Labels", unit: "pcs", cost: 0.8, price: 0, reorderLevel: 500, supplier: "SealTech Packaging", stock: { [RM]: 1800 } },

  // Filters & Treatment (replaced on a schedule)
  { sku: "FT-SED-5M", name: 'Sediment Filter 5 Micron 20" (Big Blue)', category: "Filters & Treatment", unit: "pcs", cost: 350, price: 0, reorderLevel: 4, supplier: "AquaPure Equipment Supply", stock: { [RM]: 12 }, description: "Replace every 2 to 4 weeks depending on source water" },
  { sku: "FT-SED-1M", name: 'Sediment Filter 1 Micron 20"', category: "Filters & Treatment", unit: "pcs", cost: 380, price: 0, reorderLevel: 4, supplier: "AquaPure Equipment Supply", stock: { [RM]: 10 } },
  { sku: "FT-CARB-20", name: 'Carbon Block Filter 20"', category: "Filters & Treatment", unit: "pcs", cost: 650, price: 0, reorderLevel: 2, supplier: "AquaPure Equipment Supply", stock: { [RM]: 5 }, description: "Replace monthly or when taste changes" },
  { sku: "FT-PCARB", name: "Post-Carbon Inline Filter", category: "Filters & Treatment", unit: "pcs", cost: 280, price: 0, reorderLevel: 2, supplier: "AquaPure Equipment Supply", stock: { [RM]: 3 } },
  { sku: "FT-RO-4040", name: "RO Membrane 4040", category: "Filters & Treatment", unit: "pcs", cost: 9500, price: 0, reorderLevel: 1, supplier: "AquaPure Equipment Supply", stock: { [RM]: 2 }, description: "Typically lasts 2 to 3 years" },
  { sku: "FT-UV-LAMP", name: "UV Sterilizer Lamp (replacement)", category: "Filters & Treatment", unit: "pcs", cost: 1800, price: 0, reorderLevel: 1, supplier: "AquaPure Equipment Supply", stock: { [RM]: 2 }, description: "About 9,000 hours / 1 year of use" },
  { sku: "FT-SALT-50", name: "Solar Salt for Softener (50 kg)", category: "Filters & Treatment", unit: "sack", cost: 650, price: 0, reorderLevel: 3, supplier: "SaltMaster Trading", stock: { [RM]: 10 } },
  { sku: "FT-RESIN-25", name: "Softener Resin (25 L bag)", category: "Filters & Treatment", unit: "bag", cost: 3500, price: 0, reorderLevel: 1, supplier: "AquaPure Equipment Supply", stock: { [RM]: 1 } },

  // Cleaning & Sanitation
  { sku: "CL-SANI-1G", name: "Food-grade Sanitizer (1 gal)", category: "Cleaning & Sanitation", unit: "gal", cost: 480, price: 0, reorderLevel: 2, supplier: "CleanPro Supply", stock: { [ST]: 2, [RM]: 4 } },
  { sku: "CL-BRUSH", name: "Container Washing Brush", category: "Cleaning & Sanitation", unit: "pcs", cost: 120, price: 0, reorderLevel: 3, supplier: "CleanPro Supply", stock: { [ST]: 3, [RM]: 4 } },
  { sku: "CL-DISH-1L", name: "Dishwashing Liquid 1L", category: "Cleaning & Sanitation", unit: "btl", cost: 95, price: 0, reorderLevel: 4, supplier: "CleanPro Supply", stock: { [ST]: 3, [RM]: 8 } },
  { sku: "CL-GLOVE", name: "Disposable Gloves (box of 100)", category: "Cleaning & Sanitation", unit: "box", cost: 220, price: 0, reorderLevel: 2, supplier: "CleanPro Supply", stock: { [ST]: 1, [RM]: 4 } },
  { sku: "CL-HNET", name: "Hairnet (pack of 100)", category: "Cleaning & Sanitation", unit: "pack", cost: 150, price: 0, reorderLevel: 2, supplier: "CleanPro Supply", stock: { [ST]: 1, [RM]: 3 } },

  // Dispensers & Accessories (for resale)
  { sku: "DA-DSP-TOP", name: "Hot & Cold Dispenser - Top Load", category: "Dispensers & Accessories", unit: "pcs", cost: 4200, price: 5500, reorderLevel: 2, supplier: "CoolFlow Appliances", stock: { [ST]: 2, [RM]: 3 } },
  { sku: "DA-DSP-BTM", name: "Hot & Cold Dispenser - Bottom Load", category: "Dispensers & Accessories", unit: "pcs", cost: 7800, price: 9800, reorderLevel: 1, supplier: "CoolFlow Appliances", stock: { [ST]: 1, [RM]: 1 } },
  { sku: "DA-PUMP-MAN", name: "Manual Water Pump", category: "Dispensers & Accessories", unit: "pcs", cost: 60, price: 120, reorderLevel: 10, supplier: "CoolFlow Appliances", stock: { [ST]: 12, [RM]: 20 } },
  { sku: "DA-PUMP-USB", name: "Rechargeable Electric Water Pump", category: "Dispensers & Accessories", unit: "pcs", cost: 180, price: 299, reorderLevel: 8, supplier: "CoolFlow Appliances", stock: { [ST]: 8, [RM]: 12 } },
  { sku: "DA-STAND", name: "Gallon Stand / Holder", category: "Dispensers & Accessories", unit: "pcs", cost: 250, price: 400, reorderLevel: 3, supplier: "CoolFlow Appliances", stock: { [ST]: 3, [RM]: 5 } },
];
