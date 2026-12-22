import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Pagination, TableMessage } from "@/components/common";
import { MovementBadge, Qty } from "@/components/movement";
import { useAuth } from "@/context/AuthContext";
import { useItem, useMovements } from "@/hooks/queries";
import { formatDateTime, formatMoney, formatNumber, formatSellingPrice, reasonLabel } from "@/lib/format";
import { ItemFormDialog } from "./ItemFormDialog";
import { StockBadge } from "./ItemsPage";

export default function ItemDetailPage() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const [page, setPage] = useState(1);
  const [editOpen, setEditOpen] = useState(false);
  const { data: item, isLoading, error } = useItem(id);
  const { data: moves, isLoading: movesLoading } = useMovements({ itemId: id, page, pageSize: 10 });

  if (isLoading) return <p className="text-muted-foreground">Loading...</p>;
  if (error || !item) return <p className="text-muted-foreground">Item not found.</p>;

  const info: [string, React.ReactNode][] = [
    ["SKU", <span key="sku" className="font-mono">{item.sku}</span>],
    ["Category", item.categoryName ?? "—"],
    ["Unit", item.unit],
    ["Cost price", formatMoney(item.costPrice)],
    ["Selling price", formatSellingPrice(item.sellingPrice)],
    ["Reorder level", formatNumber(item.reorderLevel)],
    ["Stock value", formatMoney(item.quantity * Number(item.costPrice))],
    ["Status", item.isActive ? "Active" : "Inactive"],
  ];

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-primary mb-2 -ml-2">
        <Link to="/items">
          <ArrowLeft /> Items
        </Link>
      </Button>
      <PageHeader
        title={item.name}
        description={item.description ?? undefined}
        actions={
          hasRole("admin") && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit
            </Button>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-2 text-sm">
              {info.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Stock by location</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right">On hand</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {item.stock.length === 0 ? (
                  <TableMessage colSpan={2}>No stock recorded yet</TableMessage>
                ) : (
                  item.stock.map((s) => (
                    <TableRow key={s.locationId}>
                      <TableCell>{s.locationName}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(s.quantity)} {item.unit}
                      </TableCell>
                    </TableRow>
                  ))
                )}
                <TableRow className="font-semibold hover:bg-transparent">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right">
                    <StockBadge quantity={item.quantity} reorderLevel={item.reorderLevel} unit={item.unit} />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Movement history</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden sm:table-cell">Location</TableHead>
                <TableHead className="hidden md:table-cell">Reference</TableHead>
                <TableHead className="hidden md:table-cell">By</TableHead>
                <TableHead className="text-right">Qty</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movesLoading || !moves?.data.length ? (
                <TableMessage colSpan={6} loading={movesLoading} />
              ) : (
                moves.data.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs whitespace-nowrap">{formatDateTime(m.createdAt)}</TableCell>
                    <TableCell>
                      <MovementBadge type={m.type} />
                      <span className="text-muted-foreground ml-2 text-xs">{reasonLabel(m.reason)}</span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{m.locationName}</TableCell>
                    <TableCell className="hidden md:table-cell">{m.referenceNo ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground hidden md:table-cell">{m.userName}</TableCell>
                    <TableCell className="text-right">
                      <Qty value={m.quantity} location={m.locationName} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <Pagination meta={moves?.meta} onPage={setPage} />
        </CardContent>
      </Card>

      <ItemFormDialog open={editOpen} onOpenChange={setEditOpen} item={item} />
    </>
  );
}
