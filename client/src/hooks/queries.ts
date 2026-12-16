import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Category,
  Dashboard,
  ItemDetail,
  ItemRow,
  Location,
  Movement,
  Paged,
  StockOnHandRow,
  Supplier,
  UserRow,
} from "@/lib/types";

type ListParams = Record<string, string | number | boolean | undefined>;

export const keys = {
  categories: ["categories"] as const,
  locations: ["locations"] as const,
  suppliers: ["suppliers"] as const,
  items: ["items"] as const,
  movements: ["movements"] as const,
  reports: ["reports"] as const,
  users: ["users"] as const,
};

/* ---------- generic master data (categories / locations / suppliers) ---------- */

export type MasterResource = "categories" | "locations" | "suppliers";
type MasterType = { categories: Category; locations: Location; suppliers: Supplier };

export function useMasterList<R extends MasterResource>(resource: R, params: ListParams = {}) {
  return useQuery({
    queryKey: [resource, params],
    queryFn: () => api.get<Paged<MasterType[R]>>(`/${resource}`, params),
    placeholderData: keepPreviousData,
  });
}

/** All rows, for dropdowns. */
export const useAllMaster = <R extends MasterResource>(resource: R) => useMasterList(resource, { all: true });

export function useSaveMaster<R extends MasterResource>(resource: R) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<MasterType[R]> & { id?: string }) =>
      id ? api.patch<MasterType[R]>(`/${resource}/${id}`, body) : api.post<MasterType[R]>(`/${resource}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: [resource] }),
  });
}

export function useDeleteMaster(resource: MasterResource) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/${resource}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [resource] }),
  });
}

/* ---------- items ---------- */

export const useItems = (params: ListParams) =>
  useQuery({
    queryKey: [...keys.items, params],
    queryFn: () => api.get<Paged<ItemRow>>("/items", params),
    placeholderData: keepPreviousData,
  });

export const useAllItems = () => useItems({ all: true });

export const useItem = (id: string | undefined) =>
  useQuery({
    queryKey: [...keys.items, "detail", id],
    queryFn: () => api.get<ItemDetail>(`/items/${id}`),
    enabled: !!id,
  });

export type ItemInput = {
  sku: string;
  name: string;
  description?: string | null;
  categoryId?: string | null;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  reorderLevel: number;
  isActive?: boolean;
};

export function useSaveItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ItemInput & { id?: string }) =>
      id ? api.patch(`/items/${id}`, body) : api.post("/items", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.items });
      qc.invalidateQueries({ queryKey: keys.reports });
    },
  });
}

/* ---------- movements ---------- */

export const useMovements = (params: ListParams) =>
  useQuery({
    queryKey: [...keys.movements, params],
    queryFn: () => api.get<Paged<Movement>>("/movements", params),
    placeholderData: keepPreviousData,
  });

export type MovementKind = "in" | "out" | "transfer" | "adjust";

export function useRecordMovement(kind: MovementKind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => api.post<{ count: number }>(`/movements/${kind}`, body),
    onSuccess: () => {
      // Stock changed: refresh anything that shows quantities.
      qc.invalidateQueries({ queryKey: keys.movements });
      qc.invalidateQueries({ queryKey: keys.items });
      qc.invalidateQueries({ queryKey: keys.reports });
    },
  });
}

/* ---------- reports ---------- */

export const useDashboard = () =>
  useQuery({ queryKey: [...keys.reports, "dashboard"], queryFn: () => api.get<Dashboard>("/reports/dashboard") });

export const useStockOnHand = (params: ListParams) =>
  useQuery({
    queryKey: [...keys.reports, "soh", params],
    queryFn: () => api.get<{ data: StockOnHandRow[]; totalValue: string }>("/reports/stock-on-hand", params),
    placeholderData: keepPreviousData,
  });

/* ---------- users ---------- */

export const useUsers = (params: ListParams) =>
  useQuery({
    queryKey: [...keys.users, params],
    queryFn: () => api.get<Paged<UserRow>>("/users", params),
    placeholderData: keepPreviousData,
  });

export function useSaveUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: Record<string, unknown> & { id?: string }) =>
      id ? api.patch(`/users/${id}`, body) : api.post("/users", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.users }),
  });
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) => api.post("/auth/change-password", body),
  });
