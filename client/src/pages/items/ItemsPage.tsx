import { useState } from "react";
import { Link } from "react-router";
import { Boxes, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Hint, InfoTip, PageHeader, Pagination, SearchInput, TableMessage, useDebounced } from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { useAuth } from "@/context/AuthContext";
import { useAllMaster, useItems } from "@/hooks/queries";
import { formatMoney, formatNumber, formatSellingPrice } from "@/lib/format";
import type { ItemRow } from "@/lib/types";
import { ItemFormDialog } from "./ItemFormDialog";

export function StockBadge({ quantity, reorderLevel, unit }: { quantity: number; reorderLevel: number; unit: string }) {
  const cls =
    quantity === 0
      ? "bg-destructive/10 text-destructive"
      : quantity <= reorderLevel
        ? "bg-highlight-soft text-highlight-soft-foreground"
        : "bg-secondary text-secondary-foreground";
  const tip =
    quantity === 0
      ? "Out of stock. Record a Stock In when new stock arrives."
      : quantity <= reorderLevel
        ? `Low stock: at or below the reorder level of ${formatNumber(reorderLevel)} ${unit}. Time to reorder.`
        : `Quantity currently in stock. Reorder level: ${formatNumber(reorderLevel)} ${unit}.`;
  return (
    <Hint content={tip}>
      <Badge variant="secondary" className={`font-semibold tabular-nums ${cls}`}>
        {formatNumber(quantity)} {unit}
      </Badge>
    </Hint>
  );
}

export default function ItemsPage() {
  const { hasRole } = useAuth();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ItemRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const debounced = useDebounced(search);

  const { data, isLoading } = useItems({
    search: debounced,
    categoryId: categoryId ?? undefined,
    page,
    includeInactive: true,
  });
  const { data: cats } = useAllMaster("categories");
  const isAdmin = hasRole("admin");

  return (
    <>
      <PageHeader
        title="Items"
        icon={Boxes}
        description="Your product catalog and current stock across all locations."
        actions={
          isAdmin && (
            <Button
              variant="highlight"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus /> New item
            </Button>
          )
        }
      />
      <Card>
        <CardContent>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search name or SKU..."
            />
            <SelectField
              className="w-full sm:w-52"
              value={categoryId}
              onChange={(v) => {
                setCategoryId(v);
                setPage(1);
              }}
              noneLabel="All categories"
              options={(cats?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Cost</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Price</TableHead>
                <TableHead className="text-right">
                  On hand
                  <InfoTip content="Total quantity left across all locations. Orange means low stock (at or below the reorder level); red means out of stock." />
                </TableHead>
                {isAdmin && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || !data?.data.length ? (
                <TableMessage colSpan={7} loading={isLoading} />
              ) : (
                data.data.map((item) => (
                  <TableRow key={item.id} className={item.isActive ? "" : "opacity-50"}>
                    <TableCell className="font-mono text-xs">{item.sku}</TableCell>
                    <TableCell>
                      <Link to={`/items/${item.id}`} className="hover:text-primary font-medium transition-colors">
                        {item.name}
                      </Link>
                      {!item.isActive && (
                        <Badge variant="outline" className="ml-2">
                          Inactive
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden md:table-cell">{item.categoryName ?? "—"}</TableCell>
                    <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatMoney(item.costPrice)}</TableCell>
                    <TableCell className={`hidden text-right tabular-nums lg:table-cell ${Number(item.sellingPrice) > 0 ? "" : "text-muted-foreground text-xs"}`}>
                      {formatSellingPrice(item.sellingPrice)}
                    </TableCell>
                    <TableCell className="text-right">
                      <StockBadge quantity={item.quantity} reorderLevel={item.reorderLevel} unit={item.unit} />
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Edit item"
                          onClick={() => {
                            setEditing(item);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <Pagination meta={data?.meta} onPage={setPage} />
        </CardContent>
      </Card>
      <ItemFormDialog open={formOpen} onOpenChange={setFormOpen} item={editing} />
    </>
  );
}
