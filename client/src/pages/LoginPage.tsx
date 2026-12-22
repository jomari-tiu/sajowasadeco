import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Navigate, useLocation, useNavigate } from "react-router";
import { BarChart3, Boxes, Droplets, Eye, EyeOff, History, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/common";
import { useAuth } from "@/context/AuthContext";
import { errorMessage } from "@/lib/api";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";

const schema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const FEATURES = [
  { icon: Boxes, title: "Real-time stock", text: "Know exactly what you have, in every location." },
  { icon: History, title: "Full audit trail", text: "Every movement records who, when and why." },
  { icon: BarChart3, title: "Reports & alerts", text: "Stock valuation and low-stock warnings." },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  if (user) return <Navigate to={from} replace />;

  const onSubmit = handleSubmit(async ({ email, password }) => {
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  return (
    <div className="bg-card grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <div className="from-sidebar relative hidden overflow-hidden bg-gradient-to-br to-[oklch(0.28_0.12_266)] p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-[28rem] rounded-full bg-white/5" />
        <div className="bg-highlight/20 pointer-events-none absolute top-1/3 right-16 size-40 rounded-full blur-3xl" />

        <div className="relative flex items-center gap-2.5">
          <div className="relative grid size-10 place-items-center rounded-xl bg-white text-primary">
            <Droplets className="size-5" />
            <span className="bg-highlight ring-sidebar absolute -top-0.5 -right-0.5 size-3 rounded-full ring-2" />
          </div>
          <div className="leading-tight">
            <p className="text-lg font-semibold tracking-tight">{APP_NAME}</p>
            <p className="text-xs text-white/60">{APP_TAGLINE}</p>
          </div>
        </div>

        <div className="relative my-auto max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Keep every item <span className="text-highlight">accounted for.</span>
          </h2>
          <p className="mt-4 text-white/70">A simple system to track your containers, seals, filters and supplies, from the stock room to every refill.</p>
          <div className="mt-10 grid gap-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-white/65">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-white/50">
          <ShieldCheck className="size-4" /> Secured with encrypted sessions and role-based access
        </p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="bg-primary text-primary-foreground grid size-10 place-items-center rounded-xl">
              <Droplets className="size-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sign in to the {APP_NAME} inventory system.</p>

          <form onSubmit={onSubmit} className="mt-8 grid gap-5" noValidate>
            <Field label="Email" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" className="h-10" placeholder="you@company.com" autoComplete="username" autoFocus {...register("email")} />
            </Field>
            <Field label="Password" htmlFor="password" error={errors.password?.message}>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="h-10 pr-10"
                  autoComplete="current-password"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 h-10">
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
          <p className="text-muted-foreground mt-8 text-center text-xs">Forgot your password? Ask your administrator to reset it.</p>
        </div>
      </div>
    </div>
  );
}
