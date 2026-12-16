import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, PageHeader, useConfirm } from "@/components/common";
import { useChangePassword } from "@/hooks/queries";
import { errorMessage } from "@/lib/api";
import { passwordRule } from "@/lib/validation";

const schema = z
  .object({
    currentPassword: z.string().min(1, "Required"),
    newPassword: passwordRule,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export default function AccountPage() {
  const change = useChangePassword();
  const [confirm, confirmDialog] = useConfirm();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { currentPassword: "", newPassword: "", confirm: "" } });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    const ok = await confirm({
      title: "Change your password?",
      description: "You'll use the new password the next time you log in.",
      confirmLabel: "Change password",
    });
    if (!ok) return;
    try {
      await change.mutateAsync({ currentPassword, newPassword });
      toast.success("Password changed");
      reset();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  return (
    <>
      <PageHeader title="My account" icon={KeyRound} description="Keep your account secure with a strong password." />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Change password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="grid gap-4">
            <Field label="Current password" htmlFor="cur" error={errors.currentPassword?.message}>
              <Input id="cur" type="password" autoComplete="current-password" {...register("currentPassword")} />
            </Field>
            <Field label="New password" htmlFor="new" error={errors.newPassword?.message}>
              <Input id="new" type="password" autoComplete="new-password" {...register("newPassword")} />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm?.message}>
              <Input id="confirm" type="password" autoComplete="new-password" {...register("confirm")} />
            </Field>
            <Button type="submit" disabled={change.isPending}>
              {change.isPending ? "Saving..." : "Update password"}
            </Button>
          </form>
        </CardContent>
      </Card>
      {confirmDialog}
    </>
  );
}
