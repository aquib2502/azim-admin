import type { Id, StockState } from "@/lib/types";

/** The inventory screen's filters, as they appear in its address. "" and "all" are not filtered. */
export type InventoryFilters = {
  q: string;
  categoryId: Id;
  state: StockState | "";
  /** The variant's own switch, `active` in the address as in the API. */
  shown: "all" | "true" | "false";
};

const STATES: readonly string[] = ["in_stock", "low", "sold_out", "untracked"] satisfies StockState[];

/** Anything the API would refuse is left out. */
export function readInventoryFilters(params: { get(name: string): string | null }): InventoryFilters {
  const state = params.get("state") ?? "";
  const active = params.get("active");
  return {
    q: (params.get("q") ?? "").trim().slice(0, 200),
    categoryId: params.get("categoryId") ?? "",
    state: STATES.includes(state) ? (state as StockState) : "",
    shown: active === "true" || active === "false" ? active : "all",
  };
}

export function inventoryHref(filters: Partial<InventoryFilters>): string {
  const { q = "", categoryId = "", state = "", shown = "all" } = filters;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (categoryId) params.set("categoryId", categoryId);
  if (state) params.set("state", state);
  if (shown !== "all") params.set("active", shown);
  const query = params.toString();
  return query ? `/inventory?${query}` : "/inventory";
}
