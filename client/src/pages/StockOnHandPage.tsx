import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BarChart3, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InfoTip, PageHeader, SearchInput, TableMessage, useDebounced } from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { useAllMaster, useStockOnHand } from "@/hooks/queries";
import { downloadCsv, formatMoney, formatNumber } from "@/lib/format";
import { StockBadge } from "./items/ItemsPage";

export default function StockOnHandPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState("");
  const [locationId, setLocationId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(params.get("lowStockOnly") === "true");
  const debounced = useDebounced(search);

  const { data: locs } = useAllMaster("locations");
  const { data: cats } = useAllMaster("categories");
  const { data, isLoading } = useStockOnHand({
    search: debounced,
    locationId: locationId ?? undefined,
    categoryId: categoryId ?? undefined,
    lowStockOnly: lowStockOnly || undefined,
  });

  const exportCsv = () => {
    if (!data) return;
    const loc = locs?.data.find((l) => l.id === locationId)?.name ?? "all-locations";
    downloadCsv(
      `stock-on-hand_${loc}_${new Date().toISOString().slice(0, 10)}.csv`,
      ["SKU", "Item", "Category", "Unit", "On hand", "Reorder level", "Unit cost", "Value"],
      data.data.map((r) => [r.sku, r.name, r.categoryName, r.unit, r.quantity, r.reorderLevel, r.costPrice, r.value]),
    );
  };

  return (
    <>
      <PageHeader
        title="Stock on Hand"
        icon={BarChart3}
        description="Current quantities and stock valuation at cost."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!data?.data.length}>
            <Download /> Export CSV
          </Button>
        }
      />
      <Card>
        <CardContent>
          <div className="mb-4 flex flex-col flex-wrap gap-2 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search name or SKU..." />
            <SelectField
              className="w-full sm:w-48"
              value={locationId}
              onChange={setLocationId}
              noneLabel="All locations"
              options={(locs?.data ?? []).map((l) => ({ value: l.id, label: l.name }))}
            />
            <SelectField
              className="w-full sm:w-48"
              value={categoryId}
              onChange={setCategoryId}
              noneLabel="All categories"
              options={(cats?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
            <div className="flex items-center gap-2 sm:ml-2">
              <Switch id="low" checked={lowStockOnly} onCheckedChange={setLowStockOnly} />
              <Label htmlFor="low">Low stock only</Label>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Item</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead className="text-right">
                  On hand
                  <InfoTip content="Quantity currently in stock for the selected location (or all locations). Orange means low stock; red means out of stock." />
                </TableHead>
                <TableHead className="hidden text-right sm:table-cell">
                  Reorder
                  <InfoTip content="Reorder level: when stock drops to this number or below, the item is flagged as low stock on the dashboard." />
                </TableHead>
                <TableHead className="hidden text-right lg:table-cell">Unit cost</TableHead>
                <TableHead className="text-right">Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || !data?.data.length ? (
                <TableMessage colSpan={7} loading={isLoading} />
              ) : (
                data.data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.sku}</TableCell>
                    <TableCell>
                      <Link to={`/items/${r.id}`} className="hover:text-primary font-medium transition-colors">
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden md:table-cell">{r.categoryName ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <StockBadge quantity={r.quantity} reorderLevel={r.reorderLevel} unit={r.unit} />
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden text-right tabular-nums sm:table-cell">{formatNumber(r.reorderLevel)}</TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{formatMoney(r.costPrice)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(r.value)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            {!!data?.data.length && (
              <TableFooter className="bg-secondary/60">
                <TableRow>
                  <TableCell colSpan={3} className="hidden md:table-cell">
                    Total ({data.data.length} items)
                  </TableCell>
                  <TableCell colSpan={3} className="md:hidden">
                    Total
                  </TableCell>
                  <TableCell colSpan={3} className="hidden text-right md:table-cell" />
                  <TableCell className="text-right tabular-nums">{formatMoney(data.totalValue)}</TableCell>
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
