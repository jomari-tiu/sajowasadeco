import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDetails, Field, PageHeader, useConfirm } from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { useAllItems, useAllMaster, useRecordMovement, useStockOnHand } from "@/hooks/queries";
import { errorMessage } from "@/lib/api";
import { formatNumber } from "@/lib/format";

const schema = z.object({
  locationId: z.string().min(1, "Select a location"),
  itemId: z.string().min(1, "Select an item"),
  countedQuantity: z.coerce.number<string | number>().int("Whole number").min(0, "Cannot be negative"),
  remarks: z.string().trim().min(3, "Explain why stock is being adjusted").max(1000),
});

export default function AdjustmentPage() {
  const record = useRecordMovement("adjust");
  const { data: locs } = useAllMaster("locations");
  const { data: items } = useAllItems();
  const [confirm, confirmDialog] = useConfirm();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { locationId: "", itemId: "", countedQuantity: 0, remarks: "" },
  });

  const [locationId, itemId, counted] = useWatch({ control, name: ["locationId", "itemId", "countedQuantity"] });
  const { data: soh } = useStockOnHand({ locationId: locationId || undefined });
  const systemQty = useMemo(
    () => (locationId && itemId ? (soh?.data.find((r) => r.id === itemId)?.quantity ?? 0) : undefined),
    [soh, locationId, itemId],
  );
  const diff = systemQty !== undefined && counted !== "" ? Number(counted) - systemQty : undefined;

  const onSubmit = handleSubmit(async (v) => {
    const item = items?.data.find((i) => i.id === v.itemId);
    const sys = systemQty ?? 0;
    const delta = v.countedQuantity - sys;
    const ok = await confirm({
      title: "Save stock adjustment?",
      description: "The system quantity will be corrected to the counted quantity. This is logged under your name and cannot be edited.",
      confirmLabel: "Save adjustment",
      details: (
        <ConfirmDetails
          rows={[
            ["Item", item ? `${item.name} (${item.sku})` : "—"],
            ["Location", locs?.data.find((l) => l.id === v.locationId)?.name ?? "—"],
            ["System qty", formatNumber(sys)],
            ["Counted qty", formatNumber(v.countedQuantity)],
            [
              "Difference",
              <span className={delta > 0 ? "text-emerald-600" : delta < 0 ? "text-rose-600" : ""}>
                {delta > 0 ? "+" : ""}
                {formatNumber(delta)}
              </span>,
            ],
            ["Reason", v.remarks],
          ]}
        />
      ),
    });
    if (!ok) return;
    try {
      await record.mutateAsync(v);
      toast.success("Stock adjusted");
      reset({ ...v, countedQuantity: 0, remarks: "", itemId: "" });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  return (
    <>
      <PageHeader
        title="Stock Adjustment"
        icon={ClipboardCheck}
        description="Correct the system quantity after a physical count. The difference is recorded in the movement history."
      />
      <Card className="max-w-2xl">
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Location" error={errors.locationId?.message}>
                <Controller
                  control={control}
                  name="locationId"
                  render={({ field }) => (
                    <SelectField
                      value={field.value || null}
                      onChange={(v) => field.onChange(v ?? "")}
                      options={(locs?.data ?? []).filter((l) => l.isActive).map((l) => ({ value: l.id, label: l.name }))}
                    />
                  )}
                />
              </Field>
              <Field label="Item" error={errors.itemId?.message}>
                <Controller
                  control={control}
                  name="itemId"
                  render={({ field }) => (
                    <SelectField
                      value={field.value || null}
                      onChange={(v) => field.onChange(v ?? "")}
                      options={(items?.data ?? []).map((i) => ({ value: i.id, label: `${i.name} (${i.sku})` }))}
                    />
                  )}
                />
              </Field>
            </div>

            <div className="bg-secondary/60 ring-primary/10 grid grid-cols-3 items-center gap-2 rounded-xl p-4 text-center ring-1">
              <div>
                <p className="text-muted-foreground text-xs">System qty</p>
                <p className="text-lg font-semibold tabular-nums">{systemQty === undefined ? "—" : formatNumber(systemQty)}</p>
              </div>
              <Field label="Counted qty" htmlFor="countedQuantity" error={errors.countedQuantity?.message} className="text-left">
                <Input id="countedQuantity" type="number" min={0} step={1} {...register("countedQuantity")} />
              </Field>
              <div>
                <p className="text-muted-foreground text-xs">Difference</p>
                <p
                  className={`text-lg font-semibold tabular-nums ${diff && diff > 0 ? "text-emerald-600" : diff && diff < 0 ? "text-rose-600" : ""}`}
                >
                  {diff === undefined ? "—" : `${diff > 0 ? "+" : ""}${formatNumber(diff)}`}
                </p>
              </div>
            </div>

            <Field label="Reason / remarks" htmlFor="remarks" error={errors.remarks?.message}>
              <Textarea id="remarks" rows={2} placeholder="e.g. Monthly count, 35 seals damaged during heat shrinking" {...register("remarks")} />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" disabled={record.isPending || diff === 0}>
                {record.isPending ? "Saving..." : "Save adjustment"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      {confirmDialog}
    </>
  );
}
