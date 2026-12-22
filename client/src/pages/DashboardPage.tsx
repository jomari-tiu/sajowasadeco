import { Link } from "react-router";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Hint } from "@/components/common";
import { MovementBadge, Qty } from "@/components/movement";
import { useAuth } from "@/context/AuthContext";
import { useDashboard } from "@/hooks/queries";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tone = "blue" | "sky" | "orange" | "indigo";
const TONES: Record<Tone, string> = {
  blue: "bg-primary text-primary-foreground",
  sky: "bg-sky-500 text-white",
  orange: "bg-highlight text-highlight-foreground",
  indigo: "bg-indigo-600 text-white",
};

function Stat({ label, value, hint, icon: Icon, tone }: { label: string; value?: string; hint?: string; icon: LucideIcon; tone: Tone }) {
  return (
    <Card className="relative">
      <CardContent className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground text-sm font-medium">{label}</p>
          {value === undefined ? (
            <Skeleton className="mt-2 h-8 w-28" />
          ) : (
            <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          )}
          {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
        </div>
        <div className={cn("grid size-11 shrink-0 place-items-center rounded-xl shadow-sm", TONES[tone])}>
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );
}

const ACTIONS: { to: string; label: string; text: string; icon: LucideIcon; roles: Role[]; featured?: boolean }[] = [
  { to: "/stock/in", label: "Stock In", text: "Receive deliveries", icon: ArrowDownToLine, roles: ["admin", "staff"], featured: true },
  { to: "/stock/out", label: "Stock Out", text: "Sales & usage", icon: ArrowUpFromLine, roles: ["admin", "staff"] },
  { to: "/stock/transfer", label: "Transfer", text: "Between locations", icon: ArrowLeftRight, roles: ["admin", "staff"] },
  { to: "/stock/adjust", label: "Adjust", text: "After a count", icon: ClipboardCheck, roles: ["admin"] },
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export default function DashboardPage() {
  const { data } = useDashboard();
  const { user, hasRole } = useAuth();
  const actions = ACTIONS.filter((a) => hasRole(...a.roles));
  const today = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  return (
    <>
      <div className="mb-6">
        <p className="text-muted-foreground text-sm">{today}</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">
          {greeting()}, {user?.name.split(" ")[0]} 👋
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active items" value={data && formatNumber(data.totals.items)} hint="In your catalog" icon={Boxes} tone="blue" />
        <Stat label="Stock value" value={data && formatMoney(data.totals.stockValue)} hint="At cost price" icon={Wallet} tone="indigo" />
        <Stat
          label="Low stock"
          value={data && formatNumber(data.totals.lowStock)}
          hint="At or below reorder level"
          icon={AlertTriangle}
          tone="orange"
        />
        <Stat label="Locations" value={data && formatNumber(data.totals.locations)} hint="Station & storage areas" icon={MapPin} tone="sky" />
      </div>

      {actions.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {actions.map(({ to, label, text, icon: Icon, featured }) => (
            <Link
              key={to}
              to={to}
              className={cn(
                "group flex items-center gap-3 rounded-xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md",
                featured
                  ? "bg-highlight text-highlight-foreground border-transparent shadow-highlight/25 shadow-sm"
                  : "bg-card hover:border-primary/30",
              )}
            >
              <div
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-lg",
                  featured ? "bg-white/20" : "bg-secondary text-primary",
                )}
              >
                <Icon className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{label}</p>
                <p className={cn("truncate text-xs", featured ? "text-white/80" : "text-muted-foreground")}>{text}</p>
              </div>
              <ArrowRight className={cn("size-4 shrink-0 transition-transform group-hover:translate-x-0.5", featured ? "" : "text-muted-foreground")} />
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="text-highlight size-4" /> Low stock alerts
            </CardTitle>
            <CardDescription>Items that need reordering</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm" className="text-primary">
                <Link to="/reports/stock-on-hand?lowStockOnly=true">
                  View all <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-1">
            {!data && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12" />)}
            {data?.lowStock.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <CheckCircle2 className="text-success size-8" />
                <p className="text-sm font-medium">All items are well stocked</p>
                <p className="text-muted-foreground text-xs">Nothing is below its reorder level.</p>
              </div>
            )}
            {data?.lowStock.map((i) => {
              const pct = i.reorderLevel > 0 ? Math.min(100, (i.quantity / i.reorderLevel) * 100) : 0;
              return (
                <Link key={i.id} to={`/items/${i.id}`} className="hover:bg-accent/50 rounded-lg p-2.5 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{i.name}</p>
                      <p className="text-muted-foreground font-mono text-[11px]">{i.sku}</p>
                    </div>
                    <Hint content={`${i.quantity} ${i.unit} left. Reorder level is ${i.reorderLevel} ${i.unit}; the item is flagged when stock drops to that number or below.`}>
                      <span className={cn("shrink-0 text-sm font-semibold tabular-nums", i.quantity === 0 ? "text-destructive" : "text-highlight-soft-foreground")}>
                        {i.quantity} <span className="text-muted-foreground font-normal">/ {i.reorderLevel} {i.unit}</span>
                      </span>
                    </Hint>
                  </div>
                  <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full">
                    <div className={cn("h-full rounded-full", i.quantity === 0 ? "bg-destructive" : "bg-highlight")} style={{ width: `${Math.max(pct, 3)}%` }} />
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent movements</CardTitle>
            <CardDescription>Latest stock activity across all locations</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm" className="text-primary">
                <Link to="/movements">
                  View all <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-1">
            {!data && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}
            {data?.recent.length === 0 && <p className="text-muted-foreground py-10 text-center text-sm">No movements yet.</p>}
            {data?.recent.map((m) => (
              <div key={m.id} className="hover:bg-accent/40 flex items-center justify-between gap-3 rounded-lg p-2.5 transition-colors">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{m.itemName}</p>
                  <p className="text-muted-foreground truncate text-xs">
                    {m.locationName} · {formatDateTime(m.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <MovementBadge type={m.type} />
                  <span className="w-16 text-right">
                    <Qty value={m.quantity} unit={m.itemUnit} location={m.locationName} />
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
