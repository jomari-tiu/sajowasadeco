import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox, Info, Search, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TableCell, TableRow } from "@/components/ui/table";
import type { Paged } from "@/lib/types";

export function PageHeader({
  title,
  description,
  actions,
  icon: Icon,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3.5">
        {Icon && (
          <div className="bg-secondary text-primary ring-primary/10 grid size-11 shrink-0 place-items-center rounded-xl ring-1">
            <Icon className="size-5" />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Field wrapper: label + control + validation message. */
export function Field({
  label,
  error,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-destructive text-xs">{error}</p>
      ) : hint ? (
        <p className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  );
}

export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative w-full sm:w-72">
      <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
      <Input className="pl-8" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

export function Pagination({ meta, onPage }: { meta?: Paged<unknown>["meta"]; onPage: (p: number) => void }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="text-muted-foreground flex items-center justify-between gap-2 pt-4 text-sm">
      <span>
        Page {meta.page} of {meta.totalPages} · {meta.total} records
      </span>
      <div className="flex gap-1">
        <Button variant="outline" size="icon" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
          aria-label="Next page"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

export function TableMessage({ colSpan, loading, children }: { colSpan: number; loading?: boolean; children?: ReactNode }) {
  if (loading)
    return (
      <>
        {Array.from({ length: 5 }, (_, i) => (
          <TableRow key={i} className="hover:bg-transparent">
            <TableCell colSpan={colSpan}>
              <Skeleton className="h-5" style={{ width: `${90 - i * 9}%` }} />
            </TableCell>
          </TableRow>
        ))}
      </>
    );
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="h-44 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="bg-secondary text-primary grid size-12 place-items-center rounded-full">
            <Inbox className="size-5" />
          </div>
          <div>
            <p className="text-sm font-medium">{children ?? "No records found"}</p>
            <p className="text-muted-foreground text-xs">Try changing your search or filters.</p>
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
}

export type ConfirmOptions = {
  title: string;
  description?: string;
  /** Optional summary rendered below the description (e.g. what will be saved). */
  details?: ReactNode;
  confirmLabel?: string;
  variant?: "default" | "destructive" | "highlight";
};

/**
 * Promise-based confirmation dialog.
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm({ title: "Save item?" }))) return;
 *   ...
 *   return <>{form}{confirmDialog}</>;
 */
export function useConfirm() {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const [open, setOpen] = useState(false);

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setState({ ...opts, resolve });
        setOpen(true);
      }),
    [],
  );

  const settle = (ok: boolean) => {
    state?.resolve(ok);
    setOpen(false);
  };

  const dialog = (
    <AlertDialog open={open} onOpenChange={(o) => !o && settle(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{state?.title}</AlertDialogTitle>
          <AlertDialogDescription>{state?.description ?? "Please review before continuing."}</AlertDialogDescription>
        </AlertDialogHeader>
        {state?.details && (
          <div className="bg-muted/60 max-h-60 overflow-y-auto rounded-lg border p-3 text-sm">{state.details}</div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => settle(false)}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={state?.variant ?? "default"} onClick={() => settle(true)}>
            {state?.confirmLabel ?? "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return [confirm, dialog] as const;
}

/** Key/value rows for confirmation summaries. */
export function ConfirmDetails({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="truncate text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  variant = "default",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: ConfirmOptions["variant"];
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={variant} onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Wraps any element with a hover / keyboard-focus tooltip explaining it. */
export function Hint({ content, children, className, side = "top" }: { content: ReactNode; children: ReactNode; className?: string; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className={`cursor-help rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${className ?? ""}`}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side={side} className="max-w-64 leading-relaxed">
        {content}
      </TooltipContent>
    </Tooltip>
  );
}

/** Small "i" icon with a tooltip, for table headers and labels. */
export function InfoTip({ content, label = "More info" }: { content: ReactNode; label?: string }) {
  return (
    <Hint content={content} className="text-muted-foreground hover:text-foreground ml-1 inline-flex align-middle">
      <Info className="size-3.5" aria-label={label} />
    </Hint>
  );
}
