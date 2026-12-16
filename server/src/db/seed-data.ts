/**
 * Starter data loaded by `pnpm db:seed:data`.
 *
 * ✏️  Replace these with Sajowasadeco's real categories, locations, suppliers and products.
 *     Items reference categories / suppliers by NAME, and opening stock by LOCATION NAME,
 *     so you only edit plain text here.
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
  { name: "Office Supplies", description: "Paper, pens, filing and desk consumables" },
  { name: "Electronics", description: "Computer accessories, cables and small devices" },
  { name: "Furniture", description: "Chairs, tables and storage" },
  { name: "Cleaning Supplies", description: "Janitorial and sanitation products" },
  { name: "Hardware & Tools", description: "Hand tools, fasteners and electrical" },
  { name: "Packaging", description: "Boxes, tape and shipping materials" },
  { name: "Pantry", description: "Coffee, water and breakroom supplies" },
];

export const LOCATIONS: SeedLocation[] = [
  { name: "Main Warehouse", address: "Main warehouse address (edit me)" },
  { name: "Branch Store", address: "Branch store address (edit me)" },
  { name: "Showroom", address: "Showroom address (edit me)" },
];

export const SUPPLIERS: SeedSupplier[] = [
  { name: "Prime Office Trading", contactPerson: "Sales Desk", email: "sales@primeoffice.example", phone: "0917 100 0001" },
  { name: "TechLink Distributors", contactPerson: "Account Manager", email: "orders@techlink.example", phone: "0917 100 0002" },
  { name: "Comfort Furniture Co.", contactPerson: "Orders", email: "orders@comfortfurniture.example", phone: "0917 100 0003" },
  { name: "CleanPro Supply", contactPerson: "Sales", email: "hello@cleanpro.example", phone: "0917 100 0004" },
  { name: "BuildRight Hardware", contactPerson: "Counter Sales", email: "sales@buildright.example", phone: "0917 100 0005" },
  { name: "PackMaster Inc.", contactPerson: "Customer Service", email: "cs@packmaster.example", phone: "0917 100 0006" },
];

const W = "Main Warehouse";
const B = "Branch Store";
const S = "Showroom";

export const ITEMS: SeedItem[] = [
  // Office Supplies
  { sku: "OF-A4-REAM", name: "A4 Bond Paper 70gsm (ream)", category: "Office Supplies", unit: "ream", cost: 210, price: 285, reorderLevel: 40, supplier: "Prime Office Trading", stock: { [W]: 180, [B]: 35, [S]: 10 } },
  { sku: "OF-LGL-REAM", name: "Legal Bond Paper 70gsm (ream)", category: "Office Supplies", unit: "ream", cost: 240, price: 320, reorderLevel: 25, supplier: "Prime Office Trading", stock: { [W]: 90, [B]: 20 } },
  { sku: "OF-PEN-BLK", name: "Ballpen Black (box of 12)", category: "Office Supplies", unit: "box", cost: 85, price: 125, reorderLevel: 20, supplier: "Prime Office Trading", stock: { [W]: 75, [B]: 18, [S]: 6 } },
  { sku: "OF-PEN-BLU", name: "Ballpen Blue (box of 12)", category: "Office Supplies", unit: "box", cost: 85, price: 125, reorderLevel: 20, supplier: "Prime Office Trading", stock: { [W]: 60, [B]: 12 } },
  { sku: "OF-STPL-01", name: "Heavy Duty Stapler", category: "Office Supplies", unit: "pcs", cost: 320, price: 480, reorderLevel: 8, supplier: "Prime Office Trading", stock: { [W]: 24, [B]: 5, [S]: 3 } },
  { sku: "OF-STPW-35", name: "Staple Wire No. 35 (box)", category: "Office Supplies", unit: "box", cost: 28, price: 45, reorderLevel: 30, supplier: "Prime Office Trading", stock: { [W]: 140, [B]: 25 } },
  { sku: "OF-FLDR-LGL", name: "Expanding Folder Legal", category: "Office Supplies", unit: "pcs", cost: 45, price: 75, reorderLevel: 30, supplier: "Prime Office Trading", stock: { [W]: 110, [B]: 22 } },
  { sku: "OF-NOTE-3X3", name: "Sticky Notes 3x3 (pad)", category: "Office Supplies", unit: "pad", cost: 22, price: 40, reorderLevel: 50, supplier: "Prime Office Trading", stock: { [W]: 260, [B]: 40, [S]: 15 } },
  { sku: "OF-MRKR-WB", name: "Whiteboard Marker (set of 4)", category: "Office Supplies", unit: "set", cost: 110, price: 165, reorderLevel: 15, supplier: "Prime Office Trading", stock: { [W]: 14, [B]: 4 } },

  // Electronics
  { sku: "EL-MOUSE-WL", name: "Wireless Mouse", category: "Electronics", unit: "pcs", cost: 350, price: 550, reorderLevel: 15, supplier: "TechLink Distributors", stock: { [W]: 60, [B]: 12, [S]: 6 } },
  { sku: "EL-KB-USB", name: "USB Keyboard", category: "Electronics", unit: "pcs", cost: 450, price: 690, reorderLevel: 12, supplier: "TechLink Distributors", stock: { [W]: 45, [B]: 10, [S]: 4 } },
  { sku: "EL-HDMI-2M", name: "HDMI Cable 2m", category: "Electronics", unit: "pcs", cost: 120, price: 250, reorderLevel: 30, supplier: "TechLink Distributors", stock: { [W]: 26, [B]: 6 } },
  { sku: "EL-FLASH-64", name: "USB Flash Drive 64GB", category: "Electronics", unit: "pcs", cost: 290, price: 450, reorderLevel: 20, supplier: "TechLink Distributors", stock: { [W]: 70, [B]: 15, [S]: 8 } },
  { sku: "EL-EXT-4G", name: "Extension Cord 4-Gang 3m", category: "Electronics", unit: "pcs", cost: 380, price: 590, reorderLevel: 10, supplier: "TechLink Distributors", stock: { [W]: 32, [B]: 8, [S]: 4 } },
  { sku: "EL-HDST-01", name: "USB Headset with Mic", category: "Electronics", unit: "pcs", cost: 650, price: 990, reorderLevel: 8, supplier: "TechLink Distributors", stock: { [W]: 5, [B]: 2 } },
  { sku: "EL-WEBC-1080", name: "Webcam 1080p", category: "Electronics", unit: "pcs", cost: 1250, price: 1890, reorderLevel: 5, supplier: "TechLink Distributors", stock: { [W]: 12, [S]: 2 } },

  // Furniture
  { sku: "FU-CHAIR-MESH", name: "Mesh Office Chair", category: "Furniture", unit: "pcs", cost: 2500, price: 3800, reorderLevel: 10, supplier: "Comfort Furniture Co.", stock: { [W]: 18, [S]: 4 } },
  { sku: "FU-CHAIR-MON", name: "Monobloc Chair", category: "Furniture", unit: "pcs", cost: 280, price: 420, reorderLevel: 30, supplier: "Comfort Furniture Co.", stock: { [W]: 120, [B]: 20 } },
  { sku: "FU-DESK-120", name: "Office Desk 120cm", category: "Furniture", unit: "pcs", cost: 4200, price: 6500, reorderLevel: 4, supplier: "Comfort Furniture Co.", stock: { [W]: 9, [S]: 2 } },
  { sku: "FU-CAB-4D", name: "Steel Filing Cabinet 4-Drawer", category: "Furniture", unit: "pcs", cost: 5800, price: 8200, reorderLevel: 3, supplier: "Comfort Furniture Co.", stock: { [W]: 6, [S]: 1 } },
  { sku: "FU-SHELF-5L", name: "Metal Storage Shelf 5-Layer", category: "Furniture", unit: "pcs", cost: 1900, price: 2850, reorderLevel: 5, supplier: "Comfort Furniture Co.", stock: { [W]: 3 } },

  // Cleaning Supplies
  { sku: "CL-ALC-1G", name: "Isopropyl Alcohol 70% (1 gal)", category: "Cleaning Supplies", unit: "gal", cost: 320, price: 450, reorderLevel: 20, supplier: "CleanPro Supply", stock: { [W]: 80, [B]: 15, [S]: 5 } },
  { sku: "CL-DISH-1L", name: "Dishwashing Liquid 1L", category: "Cleaning Supplies", unit: "btl", cost: 95, price: 145, reorderLevel: 25, supplier: "CleanPro Supply", stock: { [W]: 70, [B]: 14 } },
  { sku: "CL-TISS-12", name: "Bathroom Tissue (pack of 12)", category: "Cleaning Supplies", unit: "pack", cost: 210, price: 295, reorderLevel: 30, supplier: "CleanPro Supply", stock: { [W]: 95, [B]: 20, [S]: 6 } },
  { sku: "CL-TRASH-XL", name: "Trash Bags XL (roll of 10)", category: "Cleaning Supplies", unit: "roll", cost: 65, price: 99, reorderLevel: 40, supplier: "CleanPro Supply", stock: { [W]: 150, [B]: 30 } },
  { sku: "CL-MOP-01", name: "Floor Mop with Handle", category: "Cleaning Supplies", unit: "pcs", cost: 240, price: 360, reorderLevel: 6, supplier: "CleanPro Supply", stock: { [W]: 0, [B]: 2 } },

  // Hardware & Tools
  { sku: "HW-SCRW-SET", name: "Screwdriver Set (8 pcs)", category: "Hardware & Tools", unit: "set", cost: 380, price: 560, reorderLevel: 8, supplier: "BuildRight Hardware", stock: { [W]: 22, [B]: 5 } },
  { sku: "HW-HAMMER-16", name: "Claw Hammer 16oz", category: "Hardware & Tools", unit: "pcs", cost: 290, price: 430, reorderLevel: 8, supplier: "BuildRight Hardware", stock: { [W]: 18, [B]: 4 } },
  { sku: "HW-TAPE-5M", name: "Measuring Tape 5m", category: "Hardware & Tools", unit: "pcs", cost: 150, price: 230, reorderLevel: 12, supplier: "BuildRight Hardware", stock: { [W]: 40, [B]: 8, [S]: 3 } },
  { sku: "HW-BULB-9W", name: "LED Bulb 9W Daylight", category: "Hardware & Tools", unit: "pcs", cost: 75, price: 125, reorderLevel: 50, supplier: "BuildRight Hardware", stock: { [W]: 240, [B]: 40, [S]: 20 } },
  { sku: "HW-ETAPE-BLK", name: "Electrical Tape Black", category: "Hardware & Tools", unit: "roll", cost: 25, price: 45, reorderLevel: 40, supplier: "BuildRight Hardware", stock: { [W]: 35, [B]: 6 } },

  // Packaging
  { sku: "PK-BOX-MED", name: "Corrugated Box Medium", category: "Packaging", unit: "pcs", cost: 32, price: 55, reorderLevel: 100, supplier: "PackMaster Inc.", stock: { [W]: 400, [B]: 60 } },
  { sku: "PK-TAPE-CLR", name: "Packaging Tape Clear 2in", category: "Packaging", unit: "roll", cost: 38, price: 65, reorderLevel: 60, supplier: "PackMaster Inc.", stock: { [W]: 220, [B]: 30, [S]: 10 } },
  { sku: "PK-BUBB-1M", name: "Bubble Wrap 1m x 50m", category: "Packaging", unit: "roll", cost: 650, price: 950, reorderLevel: 5, supplier: "PackMaster Inc.", stock: { [W]: 14 } },

  // Pantry
  { sku: "PN-COFF-3IN1", name: "3-in-1 Coffee (pack of 30)", category: "Pantry", unit: "pack", cost: 210, price: 290, reorderLevel: 20, supplier: "Prime Office Trading", stock: { [W]: 65, [B]: 12, [S]: 4 } },
  { sku: "PN-WATR-500", name: "Bottled Water 500ml (case of 24)", category: "Pantry", unit: "case", cost: 180, price: 260, reorderLevel: 25, supplier: "Prime Office Trading", stock: { [W]: 22, [B]: 6 } },
  { sku: "PN-CUP-8OZ", name: "Paper Cups 8oz (pack of 50)", category: "Pantry", unit: "pack", cost: 70, price: 110, reorderLevel: 30, supplier: "Prime Office Trading", stock: { [W]: 120, [B]: 18 } },
];
