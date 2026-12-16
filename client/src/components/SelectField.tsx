import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NONE = "__none__";

export type Option = { value: string; label: string };

/**
 * Thin wrapper over the shadcn Select. Radix does not allow "" as an item value,
 * so an optional "none" choice maps to null.
 */
export function SelectField({
  id,
  value,
  onChange,
  options,
  placeholder = "Select...",
  noneLabel,
  disabled,
  className,
}: {
  id?: string;
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  options: Option[];
  placeholder?: string;
  /** If set, adds a "none" option that maps to null. */
  noneLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Select
      value={value ?? (noneLabel ? NONE : "")}
      onValueChange={(v) => onChange(v === NONE ? null : v)}
      disabled={disabled}
    >
      <SelectTrigger id={id} className={className ?? "w-full"}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {noneLabel && <SelectItem value={NONE}>{noneLabel}</SelectItem>}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
