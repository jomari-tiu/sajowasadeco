import { useState } from "react";
import { Link } from "react-router";
import { History } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InfoTip, PageHeader, Pagination, TableMessage } from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { MovementBadge, Qty } from "@/components/movement";
import { useAllMaster, useMovements } from "@/hooks/queries";
import { formatDateTime, movementLabel, reasonLabel } from "@/lib/format";
import type { MovementType } from "@/lib/types";

export default function MovementsPage() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data: locs } = useAllMaster("locations");
  const { data, isLoading } = useMovements({
    page,
    type: type ?? undefined,
    locationId: locationId ?? undefined,
    from: from || undefined,
    to: to || undefined,
  });

  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <PageHeader title="Movement History" icon={History} description="Every stock change, who made it and why. Records cannot be edited or deleted." />
      <Card>
        <CardContent>
          <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <SelectField
              value={type}
              onChange={resetPage(setType)}
              noneLabel="All types"
              options={(Object.keys(movementLabel) as MovementType[]).map((t) => ({ value: t, label: movementLabel[t] }))}
            />
            <SelectField
              value={locationId}
              onChange={resetPage(setLocationId)}
              noneLabel="All locations"
              options={(locs?.data ?? []).map((l) => ({ value: l.id, label: l.name }))}
            />
            <Input type="date" value={from} onChange={(e) => resetPage(setFrom)(e.target.value)} aria-label="From date" />
            <Input type="date" value={to} onChange={(e) => resetPage(setTo)(e.target.value)} aria-label="To date" />
            <Button
              variant="ghost"
              onClick={() => {
                setType(null);
                setLocationId(null);
                setFrom("");
                setTo("");
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden md:table-cell">Location</TableHead>
                <TableHead className="hidden lg:table-cell">Reference</TableHead>
                <TableHead className="hidden lg:table-cell">By</TableHead>
                <TableHead className="text-right">
                  Qty
                  <InfoTip content="The change in stock for that location: + means stock came in, − means stock went out. It is not the remaining balance." />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || !data?.data.length ? (
                <TableMessage colSpan={7} loading={isLoading} />
              ) : (
                data.data.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs whitespace-nowrap">{formatDateTime(m.createdAt)}</TableCell>
                    <TableCell>
                      <Link to={`/items/${m.itemId}`} className="hover:text-primary font-medium transition-colors">
                        {m.itemName}
                      </Link>
                      <div className="text-muted-foreground font-mono text-xs">{m.itemSku}</div>
                    </TableCell>
                    <TableCell>
                      <MovementBadge type={m.type} />
                      <div className="text-muted-foreground mt-0.5 text-xs">
                        {reasonLabel(m.reason)}
                        {m.supplierName ? ` · ${m.supplierName}` : ""}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{m.locationName}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {m.referenceNo ?? "—"}
                      {m.remarks && <div className="text-muted-foreground max-w-48 truncate text-xs" title={m.remarks}>{m.remarks}</div>}
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden lg:table-cell">{m.userName}</TableCell>
                    <TableCell className="text-right">
                      <Qty value={m.quantity} unit={m.itemUnit} location={m.locationName} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <Pagination meta={data?.meta} onPage={setPage} />
        </CardContent>
      </Card>
    </>
  );
}
