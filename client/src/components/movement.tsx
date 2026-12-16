import { Badge } from "@/components/ui/badge";
import { formatNumber, movementLabel } from "@/lib/format";
import type { MovementType } from "@/lib/types";

const tone: Record<MovementType, string> = {
  IN: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  TRANSFER_IN: "bg-secondary text-secondary-foreground",
  OUT: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  TRANSFER_OUT: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
  ADJUST: "bg-highlight-soft text-highlight-soft-foreground",
};

export const MovementBadge = ({ type }: { type: MovementType }) => (
  <Badge variant="secondary" className={`font-medium ${tone[type]}`}>
    {movementLabel[type]}
  </Badge>
);

export const Qty = ({ value, unit }: { value: number; unit?: string }) => (
  <span className={`text-sm font-medium tabular-nums ${value > 0 ? "text-emerald-600" : "text-rose-600"}`}>
    {value > 0 ? "+" : ""}
    {formatNumber(value)}
    {unit ? ` ${unit}` : ""}
  </span>
);
