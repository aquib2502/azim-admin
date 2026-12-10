import type { Id, InventoryRow, Paged, StockInput, StockMovement, StockResult, StockState } from "@/lib/types";
import { baseApi } from "@/store/base-api";
import { ledgerParams, type LedgerFilters } from "./ledger-values";

export type InventoryQuery = { page: number; q?: string; categoryId?: Id; state?: StockState; active?: boolean };
export type VariantChanges = { active?: boolean; lowStockThreshold?: number | null };

export const INVENTORY_PAGE_SIZE = 20;
export const LEDGER_PAGE_SIZE = 20;
/** A save that has had no answer by now is treated as unknown, and can be sent again safely. */
export const STOCK_TIMEOUT = 30_000;

/**
 * Everything a change to a variant can show up in. The product too: its form holds the variant's
 * counts, history, flags and version, and must not save an older copy over this change.
 */
const changed = (productId: Id) => [
  "Inventory" as const,
  "Ledger" as const,
  "Dashboard" as const,
  { type: "Product" as const, id: productId },
  { type: "Product" as const, id: "LIST" },
];

export const inventoryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getInventory: build.query<Paged<InventoryRow>, InventoryQuery>({
      query: ({ page, q, categoryId, state, active }) => ({
        url: "/admin/inventory",
        params: {
          page,
          pageSize: INVENTORY_PAGE_SIZE,
          ...(q ? { q } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(state ? { state } : {}),
          ...(active === undefined ? {} : { active: String(active) }),
        },
      }),
      providesTags: ["Inventory"],
    }),
    /**
     * One variant as it is now, for a dialog about to change it; null if it is gone. `opening` is
     * unique to each opening of the dialog, so nothing cached from an earlier one is ever shown.
     */
    getStockRow: build.query<InventoryRow | null, { variantId: Id; sku: string; opening: string }>({
      // There is no route for one variant; the SKU search finds it.
      query: ({ sku }) => ({ url: "/admin/inventory", params: { q: sku, pageSize: 100 }, timeout: STOCK_TIMEOUT }),
      transformResponse: (page: Paged<InventoryRow>, _meta, { variantId }) =>
        page.items.find((row) => row.variantId === variantId) ?? null,
      providesTags: ["Inventory"],
      keepUnusedDataFor: 0,
    }),
    applyStock: build.mutation<StockResult, { variantId: Id; productId: Id; input: StockInput }>({
      query: ({ variantId, input }) => ({
        url: `/admin/inventory/${variantId}/stock`,
        method: "POST",
        body: input,
        timeout: STOCK_TIMEOUT,
      }),
      // Also after a failure: the numbers on screen may be why it failed, or it may have gone in.
      invalidatesTags: (_result, _error, { productId }) => changed(productId),
    }),
    /** The shop switch and the low stock level. Both raise the product's version. */
    updateVariant: build.mutation<InventoryRow, { variantId: Id; productId: Id; changes: VariantChanges }>({
      query: ({ variantId, changes }) => ({ url: `/admin/inventory/${variantId}`, method: "PATCH", body: changes }),
      // The switch moves at once and goes back if refused.
      async onQueryStarted({ variantId, changes }, { dispatch, getState, queryFulfilled }) {
        const { active } = changes;
        if (active === undefined) return;
        const undo = inventoryApi.util.selectCachedArgsForQuery(getState(), "getInventory").map((args) =>
          dispatch(
            inventoryApi.util.updateQueryData("getInventory", args, (page) => {
              const row = page.items.find((item) => item.variantId === variantId);
              if (row) row.variantActive = active;
            }),
          ),
        );
        try {
          await queryFulfilled;
        } catch {
          undo.forEach((patch) => patch.undo());
        }
      },
      invalidatesTags: (_result, _error, { productId }) => changed(productId),
    }),
    getLedger: build.query<Paged<StockMovement>, { page: number; filters: LedgerFilters }>({
      query: ({ page, filters }) => ({
        url: "/admin/ledger",
        params: { page, pageSize: LEDGER_PAGE_SIZE, ...ledgerParams(filters) },
      }),
      providesTags: ["Ledger"],
    }),
  }),
});

export const {
  useGetInventoryQuery,
  useGetStockRowQuery,
  useApplyStockMutation,
  useUpdateVariantMutation,
  useGetLedgerQuery,
} = inventoryApi;
