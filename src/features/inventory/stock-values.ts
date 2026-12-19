import { errorCode } from "@/lib/errors";
import type { InventoryRow, MovementReason, StockInput } from "@/lib/types";

export type StockMode = StockInput["mode"];

/** The most one change may name (the API's limit). */
export const MAX_QUANTITY = 100_000;
export const MAX_NOTE = 500;

/** The reasons the API takes for each mode; the first is chosen to begin with. */
export const REASONS: Record<StockMode, MovementReason[]> = {
  add: ["received", "opening", "correction"],
  remove: ["removed", "damaged", "correction"],
  set: ["correction", "opening"],
};

export const REASON_LABELS: Record<MovementReason, string> = {
  opening: "First count",
  received: "New stock arrived",
  removed: "Sold or taken out",
  damaged: "Damaged",
  correction: "Fixing a mistake",
};

export function parseQuantity(mode: StockMode, text: string): { quantity: number } | { error: string } {
  const typed = text.trim();
  if (typed === "") return { error: "Enter how many." };
  if (!/^\d+$/.test(typed)) return { error: "Enter a whole number, digits only." };
  const quantity = Number(typed);
  if (mode !== "set" && quantity < 1) return { error: "Enter 1 or more." };
  if (quantity > MAX_QUANTITY) return { error: `Enter at most ${MAX_QUANTITY.toLocaleString("en-IN")}.` };
  return { quantity };
}

/** What the typed quantity would do to the current stock. `error` when it must not be sent. */
export function previewStock(mode: StockMode, current: number, text: string): { next: number | null; error?: string } {
  const parsed = parseQuantity(mode, text);
  if ("error" in parsed) return { next: null };
  const { quantity } = parsed;
  if (mode === "remove" && quantity > current) {
    return { next: null, error: `Only ${current} in stock, so ${quantity} cannot be removed.` };
  }
  // The API would take it and record nothing, which looks like a change that went missing.
  if (mode === "set" && quantity === current) return { next: null, error: `The stock is already ${current}.` };
  return { next: mode === "set" ? quantity : mode === "add" ? current + quantity : current - quantity };
}

export function stockInput(
  mode: StockMode,
  quantity: number,
  reason: MovementReason,
  note: string,
  requestId: string,
): StockInput {
  const trimmed = note.trim();
  return { mode, quantity, reason, ...(trimmed ? { note: trimmed } : {}), requestId };
}

/**
 * Whether a failed save may nevertheless have been stored. "refused": the server answered and
 * wrote nothing. "unknown": no proper answer, so the same request id must be sent again.
 */
export function outcomeOf(error: unknown): "refused" | "unknown" {
  const status = (error as { status?: unknown } | null | undefined)?.status;
  // Never sent: see base-api's ACCOUNT_CHANGED.
  if (status === "CUSTOM_ERROR") return "refused";
  return typeof status === "number" && status < 500 && errorCode(error) !== null ? "refused" : "unknown";
}

/** A uuid for one stock action. `crypto.randomUUID` is missing over plain http on a local network. */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** One name for a variant in labels and messages. `variantLabel` is "" without sizes or colours. */
export const rowName = ({ productTitle, variantLabel }: Pick<InventoryRow, "productTitle" | "variantLabel">) =>
  [productTitle, variantLabel].filter(Boolean).join(", ");
