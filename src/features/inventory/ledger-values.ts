import type { Id, MovementReason } from "@/lib/types";

/** "" means not filtered. `from` and `to` are whole days in India time, both included. */
export type LedgerFilters = {
  variantId: Id;
  productId: Id;
  reason: MovementReason | "";
  from: string;
  to: string;
};

export const NO_LEDGER_FILTERS: LedgerFilters = { variantId: "", productId: "", reason: "", from: "", to: "" };

export const ledgerParams = (filters: LedgerFilters): Record<string, string> =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ""));

/** The whole matching ledger: no page or pageSize. */
export function ledgerCsvHref(filters: LedgerFilters): string {
  const query = new URLSearchParams(ledgerParams(filters)).toString();
  return `/api/v1/admin/ledger.csv${query ? `?${query}` : ""}`;
}

export function dateErrors(from: string, to: string): { from?: string; to?: string } {
  const errors: { from?: string; to?: string } = {};
  // A date input reports a year such as 0202 while it is being typed; the API refuses those.
  const partial = (day: string) => day !== "" && !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(day);
  if (partial(from)) errors.from = "Enter the full date.";
  if (partial(to)) errors.to = "Enter the full date.";
  else if (from && to && !errors.from && from > to) errors.to = "This is before the From date.";
  return errors;
}

const kolkata = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** "10 Dec 2026, 1:30 am", in India time whatever the device is set to. */
export const formatKolkata = (iso: string) => kolkata.format(new Date(iso));

/** "+10" or "−7" (a true minus sign, as wide as the plus). */
export const signed = (quantity: number) =>
  `${quantity < 0 ? "−" : "+"}${Math.abs(quantity).toLocaleString("en-IN")}`;
