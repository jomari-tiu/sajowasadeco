export type Role = "admin" | "staff" | "viewer";

export type User = { id: string; name: string; email: string; role: Role };

export type UserRow = User & { isActive: boolean; lastLoginAt: string | null; createdAt: string };

export type Paged<T> = {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

export type Category = { id: string; name: string; description: string | null };
export type Location = { id: string; name: string; address: string | null; isActive: boolean };
export type Supplier = {
  id: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
};

export type ItemRow = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  costPrice: string;
  sellingPrice: string;
  reorderLevel: number;
  isActive: boolean;
  categoryId: string | null;
  categoryName: string | null;
  quantity: number;
};

export type ItemDetail = ItemRow & {
  description: string | null;
  stock: { locationId: string; locationName: string; quantity: number }[];
};

export type MovementType = "IN" | "OUT" | "ADJUST" | "TRANSFER_IN" | "TRANSFER_OUT";

export type Movement = {
  id: string;
  createdAt: string;
  type: MovementType;
  reason: string;
  quantity: number;
  referenceNo: string | null;
  remarks: string | null;
  batchId: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  itemUnit: string;
  locationName: string;
  supplierName: string | null;
  userName: string;
};

export type Dashboard = {
  totals: { items: number; locations: number; stockValue: string; lowStock: number };
  lowStock: { id: string; sku: string; name: string; unit: string; reorderLevel: number; quantity: number }[];
  recent: Pick<Movement, "id" | "createdAt" | "type" | "quantity" | "itemName" | "itemUnit" | "locationName">[];
};

export type StockOnHandRow = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  categoryName: string | null;
  reorderLevel: number;
  costPrice: string;
  quantity: number;
  value: string;
};
