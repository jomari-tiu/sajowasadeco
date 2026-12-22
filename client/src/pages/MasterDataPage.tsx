import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FolderTree, MapPin, Pencil, Plus, Trash2, Truck, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ConfirmDetails,
  ConfirmDialog,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  TableMessage,
  useConfirm,
  useDebounced,
} from "@/components/common";
import { useAuth } from "@/context/AuthContext";
import { useDeleteMaster, useMasterList, useSaveMaster, type MasterResource } from "@/hooks/queries";
import { errorMessage } from "@/lib/api";

type FieldDef = { name: string; label: string; type?: "text" | "email" | "textarea"; required?: boolean };

const CONFIG: Record<MasterResource, { title: string; singular: string; description: string; icon: LucideIcon; fields: FieldDef[] }> = {
  categories: {
    title: "Categories",
    icon: FolderTree,
    singular: "category",
    description: "Group items to make them easier to find and report on.",
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  locations: {
    title: "Locations",
    icon: MapPin,
    singular: "location",
    description: "Your refilling station, stock room or other branches where stock is kept.",
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "address", label: "Address", type: "textarea" },
    ],
  },
  suppliers: {
    title: "Suppliers",
    icon: Truck,
    singular: "supplier",
    description: "Where you buy your stock from.",
    fields: [
      { name: "name", label: "Company name", required: true },
      { name: "contactPerson", label: "Contact person" },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Phone" },
      { name: "address", label: "Address", type: "textarea" },
    ],
  },
};

const buildSchema = (fields: FieldDef[]) =>
  z.object(
    Object.fromEntries(
      fields.map((f) => {
        let s: z.ZodType = z.string().trim().max(500);
        if (f.type === "email") s = z.union([z.literal(""), z.email("Invalid email")]);
        if (f.required) s = z.string().trim().min(1, `${f.label} is required`).max(160);
        return [f.name, s];
      }),
    ),
  );

type Row = Record<string, unknown> & { id: string };

export default function MasterDataPage({ resource }: { resource: MasterResource }) {
  const cfg = CONFIG[resource];
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const debounced = useDebounced(search);

  const { data, isLoading } = useMasterList(resource, { search: debounced, page });
  const save = useSaveMaster(resource);
  const del = useDeleteMaster(resource);
  const [confirm, confirmDialog] = useConfirm();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Record<string, string>>({ resolver: zodResolver(buildSchema(cfg.fields)) as never });

  useEffect(() => {
    if (formOpen) reset(Object.fromEntries(cfg.fields.map((f) => [f.name, (editing?.[f.name] as string) ?? ""])));
  }, [formOpen, editing, cfg.fields, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const ok = await confirm({
      title: editing ? `Save changes to this ${cfg.singular}?` : `Create this ${cfg.singular}?`,
      confirmLabel: editing ? "Save changes" : `Create ${cfg.singular}`,
      details: <ConfirmDetails rows={cfg.fields.map((f) => [f.label, values[f.name]?.trim() || "—"])} />,
    });
    if (!ok) return;
    try {
      await save.mutateAsync({ ...values, id: editing?.id } as never);
      toast.success(`${cfg.singular[0]!.toUpperCase()}${cfg.singular.slice(1)} saved`);
      setFormOpen(false);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  const onDelete = async () => {
    if (!deleting) return;
    try {
      await del.mutateAsync(deleting.id);
      toast.success("Deleted");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDeleting(null);
    }
  };

  const listFields = cfg.fields.filter((f) => f.type !== "textarea").slice(0, 3);
  const rows = (data?.data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader
        title={cfg.title}
        icon={cfg.icon}
        description={cfg.description}
        actions={
          isAdmin && (
            <Button
              variant="highlight"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus /> New {cfg.singular}
            </Button>
          )
        }
      />
      <Card>
        <CardContent>
          <div className="mb-4">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
            />
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                {listFields.map((f) => (
                  <TableHead key={f.name}>{f.label}</TableHead>
                ))}
                {resource !== "suppliers" && <TableHead className="hidden md:table-cell">{cfg.fields[1]!.label}</TableHead>}
                {isAdmin && <TableHead className="w-20" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || !rows.length ? (
                <TableMessage colSpan={6} loading={isLoading} />
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id}>
                    {listFields.map((f, i) => (
                      <TableCell key={f.name} className={i === 0 ? "font-medium" : "text-muted-foreground"}>
                        {(r[f.name] as string) || "—"}
                        {i === 0 && r.isActive === false && (
                          <Badge variant="outline" className="ml-2">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                    ))}
                    {resource !== "suppliers" && (
                      <TableCell className="text-muted-foreground hidden max-w-md truncate md:table-cell">
                        {(r[cfg.fields[1]!.name] as string) || "—"}
                      </TableCell>
                    )}
                    {isAdmin && (
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Edit"
                          onClick={() => {
                            setEditing(r);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Delete" className="hover:text-destructive" onClick={() => setDeleting(r)}>
                          <Trash2 />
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

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit" : "New"} {cfg.singular}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} noValidate className="grid gap-4">
            {cfg.fields.map((f) => (
              <Field key={f.name} label={f.label} htmlFor={f.name} error={errors[f.name]?.message as string | undefined}>
                {f.type === "textarea" ? (
                  <Textarea id={f.name} rows={2} {...register(f.name)} />
                ) : (
                  <Input id={f.name} type={f.type ?? "text"} {...register(f.name)} />
                )}
              </Field>
            ))}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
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

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${cfg.singular}?`}
        description={`"${deleting?.name as string}" will be removed. Records that are already used by items or stock movements cannot be deleted.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={onDelete}
      />
    </>
  );
}
