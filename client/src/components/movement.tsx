import { Badge } from "@/components/ui/badge";
import { Hint } from "@/components/common";
import { formatNumber, movementLabel } from "@/lib/format";
import type { MovementType } from "@/lib/types";

const tone: Record<MovementType, string> = {
  IN: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  TRANSFER_IN: "bg-secondary text-secondary-foreground",
  OUT: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  TRANSFER_OUT: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300",
  ADJUST: "bg-highlight-soft text-highlight-soft-foreground",
};

const explain: Record<MovementType, string> = {
  IN: "Stock In: items received into this location, such as a supplier delivery or a return. Adds to on-hand stock.",
  OUT: "Stock Out: items that left this location: used for refills or maintenance, sold, or damaged. Subtracts from on-hand stock.",
  TRANSFER_OUT: "Transfer out: items moved from this location to another one. Your total stock does not change.",
  TRANSFER_IN: "Transfer in: items received from another location. Your total stock does not change.",
  ADJUST: "Adjustment: a correction made by the admin after a physical count, so the system matches the actual stock.",
};

export const MovementBadge = ({ type }: { type: MovementType }) => (
  <Hint content={explain[type]}>
    <Badge variant="secondary" className={`font-medium ${tone[type]}`}>
      {movementLabel[type]}
    </Badge>
  </Hint>
);

/** Signed quantity of a movement (the change, not the balance), with an explanation on hover. */
export const Qty = ({ value, unit, location }: { value: number; unit?: string; location?: string }) => {
  const amount = `${formatNumber(Math.abs(value))}${unit ? ` ${unit}` : ""}`;
  const where = location ?? "this location";
  const tip =
    value < 0
      ? `−${amount} means ${amount} went out of ${where}. This is the change, not the remaining stock. See "On hand" on the Items page for what's left.`
      : `+${amount} means ${amount} came into ${where}. This is the change, not the total stock. See "On hand" on the Items page for the current quantity.`;
  return (
    <Hint content={tip}>
      <span className={`text-sm font-medium tabular-nums ${value > 0 ? "text-emerald-600" : "text-rose-600"}`}>
        {value > 0 ? "+" : "−"}
        {formatNumber(Math.abs(value))}
        {unit ? ` ${unit}` : ""}
      </span>
    </Hint>
  );
};
