import { Suspense, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BarChart3,
  Boxes,
  ChevronDown,
  Droplets,
  ChevronRight,
  ClipboardCheck,
  FolderTree,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/context/AuthContext";
import { capitalize } from "@/lib/format";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";

type NavItem = { to: string; label: string; icon: LucideIcon; roles?: Role[] };

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard },
      { to: "/items", label: "Items", icon: Boxes },
    ],
  },
  {
    section: "Stock",
    items: [
      { to: "/stock/in", label: "Stock In", icon: ArrowDownToLine, roles: ["admin", "staff"] },
      { to: "/stock/out", label: "Stock Out", icon: ArrowUpFromLine, roles: ["admin", "staff"] },
      { to: "/stock/transfer", label: "Transfer", icon: ArrowLeftRight, roles: ["admin", "staff"] },
      { to: "/stock/adjust", label: "Adjustment", icon: ClipboardCheck, roles: ["admin"] },
      { to: "/movements", label: "Movement History", icon: History },
    ],
  },
  {
    section: "Reports",
    items: [{ to: "/reports/stock-on-hand", label: "Stock on Hand", icon: BarChart3 }],
  },
  {
    section: "Setup",
    items: [
      { to: "/categories", label: "Categories", icon: FolderTree },
      { to: "/locations", label: "Locations", icon: MapPin },
      { to: "/suppliers", label: "Suppliers", icon: Truck },
      { to: "/users", label: "Users", icon: Users, roles: ["admin"] },
    ],
  },
];

/** Finds the nav entry for the current URL, for the header breadcrumb. */
function useCrumb() {
  const { pathname } = useLocation();
  if (pathname === "/account") return { section: "Account", label: "Change password" };
  for (const g of NAV)
    for (const i of g.items) {
      if (i.to === "/" ? pathname === "/" : pathname === i.to || pathname.startsWith(`${i.to}/`)) {
        return { section: g.section, label: pathname.startsWith("/items/") ? "Item details" : i.label };
      }
    }
  return null;
}

const initialsOf = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Brand() {
  return (
    <Link to="/" className="flex h-16 items-center gap-2.5 px-5">
      <div className="relative grid size-9 place-items-center rounded-xl bg-white text-primary shadow-sm">
        <Droplets className="size-5" />
        <span className="bg-highlight absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-sidebar" />
      </div>
      <div className="leading-tight">
        <p className="font-semibold tracking-tight text-white">{APP_NAME}</p>
        <p className="text-[11px] text-white/60">{APP_TAGLINE}</p>
      </div>
    </Link>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { hasRole } = useAuth();
  return (
    <nav className="flex flex-col gap-6 px-3 py-4">
      {NAV.map((group) => {
        const items = group.items.filter((i) => !i.roles || hasRole(...i.roles));
        if (!items.length) return null;
        return (
          <div key={group.section} className="grid gap-0.5">
            <p className="mb-1 px-3 text-[10px] font-semibold tracking-[0.12em] text-white/45 uppercase">{group.section}</p>
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all",
                    isActive
                      ? "bg-white text-primary shadow-sm"
                      : "text-white/75 hover:bg-white/10 hover:text-white",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Orange indicator for the active page */}
                    <span
                      className={cn(
                        "bg-highlight absolute top-1/2 -left-3 h-5 w-1 -translate-y-1/2 rounded-r-full transition-opacity",
                        isActive ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <Icon className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-white/60 group-hover:text-white")} />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarUser() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="m-3 flex items-center gap-3 rounded-xl bg-white/10 p-3">
      <Avatar className="size-9">
        <AvatarFallback className="bg-highlight text-highlight-foreground text-xs font-semibold">{initialsOf(user.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium text-white">{user.name}</p>
        <p className="text-xs text-white/60">{capitalize(user.role)}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="text-white/70 hover:bg-white/10 hover:text-white"
        onClick={() => void logout()}
        aria-label="Log out"
      >
        <LogOut />
      </Button>
    </div>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="from-sidebar flex h-full flex-col bg-gradient-to-b to-[oklch(0.3_0.13_266)]">
      <Brand />
      <div className="flex-1 overflow-y-auto">
        <Nav onNavigate={onNavigate} />
      </div>
      <SidebarUser />
    </div>
  );
}

function PageFallback() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80" />
      <Skeleton className="mt-4 h-64 w-full rounded-xl" />
    </div>
  );
}

export function AppLayout() {
  const { user, isLoading, logout } = useAuth();
  const location = useLocation();
  const crumb = useCrumb();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (isLoading)
    return (
      <div className="grid h-screen place-items-center">
        <div className="text-muted-foreground flex items-center gap-3 text-sm">
          <span className="border-primary size-5 animate-spin rounded-full border-2 border-t-transparent" />
          Loading...
        </div>
      </div>
    );
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 md:block">
        <SidebarBody />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-0 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-card/90 sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu />
          </Button>
          {crumb && (
            <div className="flex items-center gap-1.5 text-sm">
              <span className="text-muted-foreground hidden sm:inline">{crumb.section}</span>
              <ChevronRight className="text-muted-foreground hidden size-3.5 sm:inline" />
              <span className="font-medium">{crumb.label}</span>
            </div>
          )}
          <div className="flex-1" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                aria-label="Account menu"
                className="group hover:border-border data-[state=open]:border-border data-[state=open]:bg-secondary h-10 gap-2 rounded-full border border-transparent pr-2.5 pl-1"
              >
                <Avatar className="size-8">
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                    {initialsOf(user.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-sm font-medium sm:inline">{user.name}</span>
                <ChevronDown className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>
                <div className="font-medium">{user.name}</div>
                <div className="text-muted-foreground text-xs font-normal">{user.email}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <NavLink to="/account">
                  <KeyRound /> Change password
                </NavLink>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void logout()}>
                <LogOut /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/** Blocks a route for users without one of the given roles. */
export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { hasRole } = useAuth();
  if (!hasRole(...roles)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
