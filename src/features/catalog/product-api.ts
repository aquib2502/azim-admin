import type { Id, Paged, Product, ProductInput, ProductUpdate } from "@/lib/types";
import { baseApi } from "@/store/base-api";

export type ProductQuery = { page: number; q?: string; categoryId?: Id; active?: boolean };
export type TrackingInput = { enabled: boolean; openings: { variantId: Id; quantity: number }[] };

export const PRODUCT_PAGE_SIZE = 20;

const LIST = { type: "Product", id: "LIST" } as const;
const one = (id: Id) => ({ type: "Product" as const, id });
/** Inventory rows and the dashboard show products' variants, prices and flags. */
const STOCK_VIEWS = ["Inventory", "Dashboard"] as const;

export const productApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProducts: build.query<Paged<Product>, ProductQuery>({
      query: ({ page, q, categoryId, active }) => ({
        url: "/admin/products",
        params: {
          page,
          pageSize: PRODUCT_PAGE_SIZE,
          ...(q ? { q } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(active === undefined ? {} : { active: String(active) }),
        },
      }),
      providesTags: (result) => [LIST, ...(result?.items.map((product) => one(product.id)) ?? [])],
    }),
    getProduct: build.query<Product, Id>({
      query: (id) => `/admin/products/${id}`,
      providesTags: (_result, _error, id) => [one(id)],
    }),
    createProduct: build.mutation<Product, ProductInput>({
      query: (body) => ({ url: "/admin/products", method: "POST", body }),
      invalidatesTags: (_result, error) => (error ? [] : [LIST, ...STOCK_VIEWS]),
    }),
    /** Replaces the product. A stale `version` answers 409 CONFLICT and changes nothing. */
    updateProduct: build.mutation<Product, { id: Id; input: ProductUpdate }>({
      query: ({ id, input }) => ({ url: `/admin/products/${id}`, method: "PATCH", body: input }),
      async onQueryStarted({ id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(productApi.util.upsertQueryData("getProduct", id, data));
        } catch {
          // The form shows the failure.
        }
      },
      invalidatesTags: (_result, error) => (error ? [] : [LIST, ...STOCK_VIEWS]),
    }),
    /** The list's switch: changes nothing else and needs no version. Moves at once, back if refused. */
    setProductActive: build.mutation<Product, { id: Id; active: boolean }>({
      query: ({ id, active }) => ({ url: `/admin/products/${id}/active`, method: "PATCH", body: { active } }),
      async onQueryStarted({ id, active }, { dispatch, getState, queryFulfilled }) {
        const undo = productApi.util
          .selectCachedArgsForQuery(getState(), "getProducts")
          .map((args) =>
            dispatch(
              productApi.util.updateQueryData("getProducts", args, (page) => {
                const product = page.items.find((item) => item.id === id);
                if (product) product.active = active;
              }),
            ),
          );
        try {
          const { data } = await queryFulfilled;
          // The version went up: an open form must learn of it.
          dispatch(productApi.util.upsertQueryData("getProduct", id, data));
        } catch {
          undo.forEach((patch) => patch.undo());
        }
      },
      invalidatesTags: (_result, error) => (error ? [] : [LIST, ...STOCK_VIEWS]),
    }),
    deleteProduct: build.mutation<void, Id>({
      query: (id) => ({ url: `/admin/products/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, error) => (error ? [] : [LIST, ...STOCK_VIEWS]),
    }),
    /**
     * Starts or stops counting stock. Starting sets each variant to its opening quantity (every
     * variant of the product must be listed). Answers with no body and changes `version`:
     * the product is read again.
     */
    setTracking: build.mutation<void, { id: Id } & TrackingInput>({
      query: ({ id, enabled, openings }) => ({
        url: `/admin/products/${id}/tracking`,
        method: "PUT",
        body: { enabled, openings },
      }),
      // Also after a refusal: the product may have changed under the dialog.
      invalidatesTags: (_result, _error, { id }) => [one(id), LIST, ...STOCK_VIEWS, "Ledger"],
    }),
  }),
});

export const {
  useGetProductsQuery,
  useGetProductQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useSetProductActiveMutation,
  useDeleteProductMutation,
  useSetTrackingMutation,
} = productApi;
