import { useMemo } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Plus, Trash2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDetails, Field, PageHeader, useConfirm } from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { useAllItems, useAllMaster, useRecordMovement, useStockOnHand } from "@/hooks/queries";
import { errorMessage } from "@/lib/api";
import { formatNumber, reasonLabel } from "@/lib/format";

type Mode = "in" | "out" | "transfer";

const REASONS: Record<Exclude<Mode, "transfer">, string[]> = {
  in: ["purchase", "return", "opening", "other"],
  out: ["sale", "usage", "damaged", "expired", "other"],
};

const COPY: Record<Mode, { title: string; description: string; submit: string; icon: LucideIcon }> = {
  in: {
    icon: ArrowDownToLine, title: "Stock In", description: "Record deliveries from suppliers into the stock room or station (containers, seals, filters, supplies).", submit: "Receive stock" },
  out: { icon: ArrowUpFromLine, title: "Stock Out", description: "Record supplies used for refills and maintenance, items sold, and damaged or leaking containers.", submit: "Release stock" },
  transfer: { icon: ArrowLeftRight, title: "Transfer", description: "Move stock between locations, for example from the stock room to the refilling station.", submit: "Transfer stock" },
};

const lineSchema = z.object({
  itemId: z.string().min(1, "Select an item"),
  quantity: z.coerce.number<string | number>().int("Whole number").positive("Must be more than 0"),
});

const schema = z
  .object({
    mode: z.enum(["in", "out", "transfer"]),
    locationId: z.string().min(1, "Select a location"),
    toLocationId: z.string().optional(),
    reason: z.string().optional(),
    supplierId: z.string().nullable().optional(),
    referenceNo: z.string().max(80).optional(),
    remarks: z.string().max(1000).optional(),
    lines: z.array(lineSchema).min(1, "Add at least one item"),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "transfer") {
      if (!v.toLocationId) ctx.addIssue({ code: "custom", path: ["toLocationId"], message: "Select a destination" });
      else if (v.toLocationId === v.locationId)
        ctx.addIssue({ code: "custom", path: ["toLocationId"], message: "Must differ from source" });
    } else if (!v.reason) ctx.addIssue({ code: "custom", path: ["reason"], message: "Select a reason" });
  });

export default function StockMovementPage({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const record = useRecordMovement(mode);
  const { data: locs } = useAllMaster("locations");
  const { data: sups } = useAllMaster("suppliers");
  const { data: items } = useAllItems();
  const copy = COPY[mode];
  const [confirm, confirmDialog] = useConfirm();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      mode,
      locationId: "",
      toLocationId: "",
      reason: mode === "in" ? "purchase" : mode === "out" ? "sale" : undefined,
      supplierId: null,
      referenceNo: "",
      remarks: "",
      lines: [{ itemId: "", quantity: 1 }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const locationId = useWatch({ control, name: "locationId" });
  const lines = useWatch({ control, name: "lines" });

  // Available quantity at the selected source location (for Out / Transfer).
  const { data: soh } = useStockOnHand({ locationId: locationId || undefined });
  const available = useMemo(() => new Map(soh?.data.map((r) => [r.id, r.quantity])), [soh]);

  const itemMap = useMemo(() => new Map(items?.data.map((i) => [i.id, i])), [items]);
  const activeLocations = (locs?.data ?? []).filter((l) => l.isActive).map((l) => ({ value: l.id, label: l.name }));
  const itemOptions = (items?.data ?? []).map((i) => ({ value: i.id, label: `${i.name} (${i.sku})` }));

  const onSubmit = handleSubmit(async (v) => {
    const body =
      mode === "transfer"
        ? { fromLocationId: v.locationId, toLocationId: v.toLocationId, referenceNo: v.referenceNo, remarks: v.remarks, lines: v.lines.map(({ itemId, quantity }) => ({ itemId, quantity })) }
        : {
            locationId: v.locationId,
            reason: v.reason,
            referenceNo: v.referenceNo,
            remarks: v.remarks,
            ...(mode === "in" ? { supplierId: v.supplierId } : {}),
            lines: v.lines.map(({ itemId, quantity }) => ({ itemId, quantity })),
          };

    const locName = (id?: string | null) => locs?.data.find((l) => l.id === id)?.name ?? "—";
    const totalQty = v.lines.reduce((n, l) => n + l.quantity, 0);
    const ok = await confirm({
      title: `Confirm ${copy.title.toLowerCase()}?`,
      description:
        mode === "transfer"
          ? `Stock will move from ${locName(v.locationId)} to ${locName(v.toLocationId)}. Saved movements cannot be edited.`
          : mode === "in"
            ? `On-hand quantities at ${locName(v.locationId)} will increase. Saved movements cannot be edited.`
            : `On-hand quantities at ${locName(v.locationId)} will decrease. Saved movements cannot be edited.`,
      confirmLabel: copy.submit,
      variant: "highlight",
      details: (
        <div className="grid gap-3">
          <ConfirmDetails
            rows={[
              ...(mode === "transfer"
                ? ([
                    ["From", locName(v.locationId)],
                    ["To", locName(v.toLocationId)],
                  ] as [string, string][])
                : ([
                    ["Location", locName(v.locationId)],
                    ["Reason", reasonLabel(v.reason ?? "")],
                  ] as [string, string][])),
              ...(mode === "in" && v.supplierId
                ? ([["Supplier", sups?.data.find((s) => s.id === v.supplierId)?.name ?? "—"]] as [string, string][])
                : []),
              ...(v.referenceNo ? ([["Reference", v.referenceNo]] as [string, string][]) : []),
            ]}
          />
          <ul className="grid gap-1 border-t pt-3">
            {v.lines.map((l, i) => {
              const it = itemMap.get(l.itemId);
              return (
                <li key={i} className="flex justify-between gap-3">
                  <span className="truncate">{it?.name ?? "Item"}</span>
                  <span className="font-medium whitespace-nowrap tabular-nums">
                    {mode === "out" ? "−" : mode === "in" ? "+" : ""}
                    {formatNumber(l.quantity)} {it?.unit}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-muted-foreground border-t pt-2 text-xs">
            {v.lines.length} {v.lines.length === 1 ? "line" : "lines"}, {formatNumber(totalQty)} total {totalQty === 1 ? "unit" : "units"}
          </p>
        </div>
      ),
    });
    if (!ok) return;

    try {
      await record.mutateAsync(body);
      toast.success(`${copy.title} recorded`);
      reset();
      navigate("/movements");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  return (
    <>
      <PageHeader title={copy.title} icon={copy.icon} description={copy.description} />
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={mode === "transfer" ? "From location" : "Location"} error={errors.locationId?.message}>
              <Controller
                control={control}
                name="locationId"
                render={({ field }) => (
                  <SelectField value={field.value || null} onChange={(v) => field.onChange(v ?? "")} options={activeLocations} placeholder="Select location" />
                )}
              />
            </Field>
            {mode === "transfer" ? (
              <Field label="To location" error={errors.toLocationId?.message}>
                <Controller
                  control={control}
                  name="toLocationId"
                  render={({ field }) => (
                    <SelectField value={field.value || null} onChange={(v) => field.onChange(v ?? "")} options={activeLocations} placeholder="Select destination" />
                  )}
                />
              </Field>
            ) : (
              <Field label="Reason" error={errors.reason?.message}>
                <Controller
                  control={control}
                  name="reason"
                  render={({ field }) => (
                    <SelectField
                      value={field.value ?? null}
                      onChange={(v) => field.onChange(v ?? undefined)}
                      options={REASONS[mode].map((r) => ({ value: r, label: reasonLabel(r) }))}
                    />
                  )}
                />
              </Field>
            )}
            {mode === "in" && (
              <Field label="Supplier">
                <Controller
                  control={control}
                  name="supplierId"
                  render={({ field }) => (
                    <SelectField
                      value={field.value ?? null}
                      onChange={field.onChange}
                      noneLabel="No supplier"
                      options={(sups?.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
                    />
                  )}
                />
              </Field>
            )}
            <Field label="Reference no." htmlFor="referenceNo" hint="PO, invoice, DR or receipt number">
              <Input id="referenceNo" {...register("referenceNo")} />
            </Field>
            <Field label="Remarks" htmlFor="remarks" className="sm:col-span-2">
              <Textarea id="remarks" rows={1} {...register("remarks")} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
            <CardDescription>{errors.lines?.root?.message ?? errors.lines?.message ?? "Add each item and quantity."}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {fields.map((f, idx) => {
              const line = lines?.[idx];
              const item = line?.itemId ? itemMap.get(line.itemId) : undefined;
              const avail = line?.itemId && locationId ? (available.get(line.itemId) ?? 0) : undefined;
              const over = mode !== "in" && avail !== undefined && Number(line?.quantity) > avail;
              return (
                <div key={f.id} className="bg-muted/30 relative grid items-start gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_160px_auto]">
                  <span className="bg-primary text-primary-foreground absolute -top-2.5 -left-2.5 grid size-6 place-items-center rounded-full text-xs font-semibold shadow-sm">
                    {idx + 1}
                  </span>
                  <Field label="Item" error={errors.lines?.[idx]?.itemId?.message}>
                    <Controller
                      control={control}
                      name={`lines.${idx}.itemId`}
                      render={({ field }) => (
                        <SelectField value={field.value || null} onChange={(v) => field.onChange(v ?? "")} options={itemOptions} placeholder="Select item" />
                      )}
                    />
                  </Field>
                  <Field
                    label={`Qty${item ? ` (${item.unit})` : ""}`}
                    error={errors.lines?.[idx]?.quantity?.message ?? (over ? `Only ${avail} available` : undefined)}
                    hint={avail !== undefined && mode !== "in" ? `Available: ${formatNumber(avail)}` : undefined}
                  >
                    <Input type="number" min={1} step={1} {...register(`lines.${idx}.quantity`)} />
                  </Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="sm:mt-6"
                    disabled={fields.length === 1}
                    onClick={() => remove(idx)}
                    aria-label="Remove line"
                  >
                    <Trash2 />
                  </Button>
                </div>
              );
            })}
            <div>
              <Button type="button" variant="outline" className="border-primary/40 text-primary hover:bg-secondary border-dashed" onClick={() => append({ itemId: "", quantity: 1 })}>
                <Plus /> Add item
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" variant="highlight" disabled={record.isPending}>
            {record.isPending ? "Saving..." : copy.submit}
          </Button>
        </div>
      </form>
      {confirmDialog}
    </>
  );
}
