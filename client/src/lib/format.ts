import type { MovementType } from "./types";

const currency = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const number = new Intl.NumberFormat("en-PH");
const dateTime = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" });

export const formatMoney = (v: string | number) => currency.format(Number(v));
/** Selling price, or a label for internal-use supplies (price 0) such as seals and filters. */
export const formatSellingPrice = (v: string | number) => (Number(v) > 0 ? formatMoney(v) : "Not for sale");
export const formatNumber = (v: number) => number.format(v);
export const formatDateTime = (v: string) => dateTime.format(new Date(v));

export const movementLabel: Record<MovementType, string> = {
  IN: "Stock In",
  OUT: "Stock Out",
  ADJUST: "Adjustment",
  TRANSFER_IN: "Transfer In",
  TRANSFER_OUT: "Transfer Out",
};

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Display labels for movement reasons (wording for a water refilling station). Stored values stay the same. */
const REASON_LABEL: Record<string, string> = {
  usage: "Used (refills, maintenance)",
  damaged: "Damaged / leaking",
  opening: "Opening stock",
  count: "Physical count",
};
export const reasonLabel = (r: string) => REASON_LABEL[r] ?? capitalize(r);

/** Builds a CSV file from rows and triggers a download. Values are quoted and formula-injection safe. */
export function downloadCsv(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    let s = v === null ? "" : String(v);
    // Prevent spreadsheet formula injection (=, +, -, @ at the start of a cell).
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
