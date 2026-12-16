import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, Lock, Pencil, Plus, ShieldCheck, UserPlus, Users, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ConfirmDetails,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  TableMessage,
  useConfirm,
  useDebounced,
} from "@/components/common";
import { SelectField } from "@/components/SelectField";
import { useAuth } from "@/context/AuthContext";
import { useSaveUser, useUsers } from "@/hooks/queries";
import { errorMessage } from "@/lib/api";
import { capitalize, formatDateTime } from "@/lib/format";
import type { Role, UserRow } from "@/lib/types";
import { passwordRule } from "@/lib/validation";

const ROLE_HELP: Record<Role, string> = {
  admin: "Full access: setup, users, adjustments",
  staff: "Record stock in / out / transfers; view reports",
  viewer: "Read-only access to items and reports",
};

/** Roles the admin can give from this screen. The admin account comes from the seeder. */
const ASSIGNABLE: Role[] = ["staff", "viewer"];

const ROLE_CARDS = [
  { role: "staff" as const, icon: Warehouse, title: "Staff", text: "Warehouse or store personnel who receive, release and transfer stock." },
  { role: "viewer" as const, icon: Eye, title: "Viewer", text: "Owners, managers or auditors who only need to see stock and reports." },
];

const schema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(1, "Name is required").max(120),
    email: z.email("Invalid email"),
    role: z.enum(["admin", "staff", "viewer"]),
    isActive: z.boolean(),
    password: z.union([z.literal(""), passwordRule]),
  })
  .refine((v) => v.id || v.password, { path: ["password"], message: "Password is required for new users" });

export default function UsersPage() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [open, setOpen] = useState(false);
  const [newRole, setNewRole] = useState<Role>("staff");
  const debounced = useDebounced(search);
  const { data, isLoading } = useUsers({ search: debounced, page });
  const save = useSaveUser();
  const [confirm, confirmDialog] = useConfirm();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (open)
      reset(
        editing
          ? { id: editing.id, name: editing.name, email: editing.email, role: editing.role, isActive: editing.isActive, password: "" }
          : { name: "", email: "", role: newRole, isActive: true, password: "" },
      );
  }, [open, editing, newRole, reset]);

  const editingAdmin = editing?.role === "admin";

  const onSubmit = handleSubmit(async ({ id, password, email, role, isActive, name }) => {
    const disabling = !!editing && editing.isActive && !isActive && !editingAdmin;
    const ok = await confirm({
      title: id ? "Save changes to this user?" : "Create this user account?",
      description: disabling
        ? "This account will be disabled and the person will no longer be able to log in."
        : id
          ? "The account will be updated."
          : "Share the email and password with the person privately. They should change the password after first login.",
      confirmLabel: id ? "Save changes" : "Create account",
      variant: disabling ? "destructive" : "default",
      details: (
        <ConfirmDetails
          rows={[
            ["Name", name],
            ["Email", email ?? editing?.email ?? "—"],
            ["Role", editingAdmin ? "Admin" : capitalize(role)],
            ...(id
              ? ([
                  ["Password", password ? "Will be changed" : "Unchanged"],
                  ...(editingAdmin ? [] : [["Status", isActive ? "Active" : "Disabled"]]),
                ] as [string, string][])
              : []),
          ]}
        />
      ),
    });
    if (!ok) return;
    try {
      // Email is the login identity and can't be changed after creation.
      // Administrator accounts: only name and password can be changed.
      const body = id
        ? { id, name, ...(editingAdmin ? {} : { role, isActive }), ...(password ? { password } : {}) }
        : { name, email, role, password };
      await save.mutateAsync(body);
      toast.success(id ? "User updated" : "User created");
      setOpen(false);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  const role = useWatch({ control, name: "role" }) as Role | undefined;
  const onlyAdmin = !search && data?.meta.total === 1;
  const openNew = (r: Role = "staff") => {
    setEditing(null);
    setNewRole(r);
    setOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Users"
        icon={Users}
        description="Manage who can access the system and what they can do."
        actions={
          <Button variant="highlight" onClick={() => openNew()}>
            <Plus /> New user
          </Button>
        }
      />
      {onlyAdmin && (
        <Card className="border-primary/20 from-secondary/70 to-card mb-4 bg-gradient-to-br">
          <CardContent>
            <div className="flex items-start gap-3">
              <div className="bg-highlight text-highlight-foreground grid size-10 shrink-0 place-items-center rounded-xl">
                <UserPlus className="size-5" />
              </div>
              <div>
                <p className="font-semibold">Set up your team</p>
                <p className="text-muted-foreground text-sm">
                  You're the only user so far. Create an account for each person who will use the system.
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {ROLE_CARDS.map(({ role: r, icon: Icon, title, text }) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => openNew(r)}
                  className="bg-card hover:border-primary/40 group flex items-start gap-3 rounded-xl border p-4 text-left transition-all hover:shadow-sm"
                >
                  <div className="bg-secondary text-primary grid size-9 shrink-0 place-items-center rounded-lg">
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      Add a {title} account <span className="text-primary transition-transform group-hover:translate-x-0.5">→</span>
                    </p>
                    <p className="text-muted-foreground mt-0.5 text-xs">{text}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent>
          <div className="mb-4">
            <SearchInput value={search} onChange={(v) => (setSearch(v), setPage(1))} placeholder="Search name or email..." />
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Last login</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || !data?.data.length ? (
                <TableMessage colSpan={5} loading={isLoading} />
              ) : (
                data.data.map((u) => (
                  <TableRow key={u.id} className={u.isActive ? "" : "opacity-50"}>
                    <TableCell className="font-medium">
                      {u.name} {u.id === me?.id && <span className="text-muted-foreground text-xs">(you)</span>}
                      {!u.isActive && (
                        <Badge variant="outline" className="ml-2">
                          Disabled
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden sm:table-cell">{u.email}</TableCell>
                    <TableCell>
                      {u.role === "admin" ? (
                        <Badge className="gap-1">
                          <ShieldCheck className="size-3" /> Admin
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className={u.role === "staff" ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}>
                          {capitalize(u.role)}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden text-xs md:table-cell">
                      {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit user"
                        onClick={() => {
                          setEditing(u);
                          setOpen(true);
                        }}
                      >
                        <Pencil />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <Pagination meta={data?.meta} onPage={setPage} />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit user" : "New user"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} noValidate className="grid gap-4">
            <Field label="Full name" htmlFor="name" error={errors.name?.message}>
              <Input id="name" {...register("name")} />
            </Field>
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" disabled={!!editing} {...register("email")} />
            </Field>
            <Field label="Role" error={errors.role?.message} hint={role ? ROLE_HELP[role] : undefined}>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  editingAdmin ? (
                    <div className="bg-muted text-muted-foreground flex h-8 items-center gap-2 rounded-lg border px-2.5 text-sm">
                      <Lock className="size-3.5" /> Administrator (cannot be changed)
                    </div>
                  ) : (
                    <SelectField
                      value={field.value ?? null}
                      onChange={(v) => field.onChange(v ?? "staff")}
                      options={ASSIGNABLE.map((r) => ({ value: r, label: capitalize(r) }))}
                    />
                  )
                )}
              />
            </Field>
            <Field
              label={editing ? "New password" : "Password"}
              htmlFor="password"
              error={errors.password?.message}
              hint={editing ? "Leave blank to keep the current password" : "Min. 8 characters with upper, lower and a number"}
            >
              <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
            </Field>
            {editing && !editingAdmin && (
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <div className="flex items-center gap-2">
                    <Switch id="isActive" checked={field.value} onCheckedChange={field.onChange} />
                    <Label htmlFor="isActive">Account active</Label>
                  </div>
                )}
              />
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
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
    </>
  );
}
