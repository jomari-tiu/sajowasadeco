import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ConfirmDetails, Field, useConfirm } from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { useAllMaster, useSaveItem } from "@/hooks/queries";
import { errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { ItemRow } from "@/lib/types";

const schema = z.object({
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required")
    .max(64)
    .regex(/^[A-Za-z0-9._-]+$/, "Letters, numbers, dot, dash, underscore only"),
  name: z.string().trim().min(1, "Name is required").max(200),
  description: z.string().max(2000).optional(),
  categoryId: z.string().nullable(),
  unit: z.string().trim().min(1, "Unit is required").max(20),
  costPrice: z.coerce.number<string | number>().min(0, "Must be 0 or more"),
  sellingPrice: z.coerce.number<string | number>().min(0, "Must be 0 or more"),
  reorderLevel: z.coerce.number<string | number>().int("Whole number only").min(0),
  isActive: z.boolean(),
});

type FormIn = z.input<typeof schema>;

const empty: FormIn = {
  sku: "",
  name: "",
  description: "",
  categoryId: null,
  unit: "pcs",
  costPrice: 0,
  sellingPrice: 0,
  reorderLevel: 0,
  isActive: true,
};

export function ItemFormDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  item?: (ItemRow & { description?: string | null }) | null;
}) {
  const save = useSaveItem();
  const { data: cats } = useAllMaster("categories");
  const [confirm, confirmDialog] = useConfirm();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: empty });

  useEffect(() => {
    if (open)
      reset(
        item
          ? {
              sku: item.sku,
              name: item.name,
              description: item.description ?? "",
              categoryId: item.categoryId,
              unit: item.unit,
              costPrice: item.costPrice,
              sellingPrice: item.sellingPrice,
              reorderLevel: item.reorderLevel,
              isActive: item.isActive,
            }
          : empty,
      );
  }, [open, item, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const category = cats?.data.find((c) => c.id === values.categoryId)?.name ?? "No category";
    const ok = await confirm({
      title: item ? "Save changes to this item?" : "Create this item?",
      description: item
        ? "The item details will be updated. Stock on hand is not affected."
        : "The item will start with 0 on hand. Use Stock In to add quantity.",
      confirmLabel: item ? "Save changes" : "Create item",
      details: (
        <ConfirmDetails
          rows={[
            ["SKU", values.sku.toUpperCase()],
            ["Name", values.name],
            ["Category", category],
            ["Unit", values.unit],
            ["Cost / Selling", `${formatMoney(values.costPrice)} / ${formatMoney(values.sellingPrice)}`],
            ["Reorder level", values.reorderLevel],
            ["Status", values.isActive ? "Active" : "Inactive"],
          ]}
        />
      ),
    });
    if (!ok) return;
    try {
      await save.mutateAsync({ ...values, id: item?.id });
      toast.success(item ? "Item updated" : "Item created");
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? "Edit item" : "New item"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU" htmlFor="sku" error={errors.sku?.message}>
              <Input id="sku" className="uppercase" {...register("sku")} />
            </Field>
            <Field label="Unit" htmlFor="unit" error={errors.unit?.message} hint="e.g. pcs, pack, sack, gal">
              <Input id="unit" {...register("unit")} />
            </Field>
          </div>
          <Field label="Name" htmlFor="name" error={errors.name?.message}>
            <Input id="name" {...register("name")} />
          </Field>
          <Field label="Category" htmlFor="categoryId">
            <Controller
              control={control}
              name="categoryId"
              render={({ field }) => (
                <SelectField
                  id="categoryId"
                  value={field.value}
                  onChange={field.onChange}
                  noneLabel="No category"
                  options={(cats?.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                />
              )}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Cost price" htmlFor="costPrice" error={errors.costPrice?.message}>
              <Input id="costPrice" type="number" step="0.01" min={0} {...register("costPrice")} />
            </Field>
            <Field label="Selling price" htmlFor="sellingPrice" error={errors.sellingPrice?.message} hint="0 = not for sale (supplies)">
              <Input id="sellingPrice" type="number" step="0.01" min={0} {...register("sellingPrice")} />
            </Field>
            <Field label="Reorder level" htmlFor="reorderLevel" error={errors.reorderLevel?.message}>
              <Input id="reorderLevel" type="number" step="1" min={0} {...register("reorderLevel")} />
            </Field>
          </div>
          <Field label="Description" htmlFor="description">
            <Textarea id="description" rows={2} {...register("description")} />
          </Field>
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Switch id="isActive" checked={field.value} onCheckedChange={field.onChange} />
                <Label htmlFor="isActive">Active</Label>
              </div>
            )}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
        {confirmDialog}
      </DialogContent>
    </Dialog>
  );
}
