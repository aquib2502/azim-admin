import type { Category, CategoryInput, Colour, ColourInput, Id } from "@/lib/types";
import { baseApi } from "@/store/base-api";

/** Inventory rows and the dashboard name the category. */
const CATEGORY_TAGS = ["Category", "Inventory", "Dashboard"] as const;
/** Products carry their variants' colours; inventory labels name them. */
const COLOUR_TAGS = ["Colour", "Product", "Inventory"] as const;

export const catalogApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every category, in shop order. A bare array, not paged. */
    getCategories: build.query<Category[], void>({
      query: () => "/admin/categories",
      providesTags: ["Category"],
    }),
    createCategory: build.mutation<Category, CategoryInput>({
      query: (body) => ({ url: "/admin/categories", method: "POST", body }),
      invalidatesTags: (_result, error) => (error ? [] : CATEGORY_TAGS),
    }),
    updateCategory: build.mutation<Category, { id: Id; changes: Partial<CategoryInput> }>({
      query: ({ id, changes }) => ({ url: `/admin/categories/${id}`, method: "PATCH", body: changes }),
      // The list's switch moves at once and goes back if refused.
      async onQueryStarted({ id, changes }, { dispatch, queryFulfilled }) {
        const { active } = changes;
        if (active === undefined) return;
        const switched = dispatch(
          catalogApi.util.updateQueryData("getCategories", undefined, (list) => {
            const category = list.find((item) => item.id === id);
            if (category) category.active = active;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          switched.undo();
        }
      },
      invalidatesTags: (_result, error) => (error ? [] : CATEGORY_TAGS),
    }),
    deleteCategory: build.mutation<void, Id>({
      query: (id) => ({ url: `/admin/categories/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, error) => (error ? [] : CATEGORY_TAGS),
    }),
    /** `ids` must name every category once. The list moves at once and goes back if refused. */
    orderCategories: build.mutation<void, Id[]>({
      query: (ids) => ({ url: "/admin/categories/order", method: "PUT", body: { ids } }),
      async onQueryStarted(ids, { dispatch, queryFulfilled }) {
        const moved = dispatch(
          catalogApi.util.updateQueryData("getCategories", undefined, (list) => {
            list.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          moved.undo();
        }
      },
      // Also after a refusal: the list here may be out of date.
      invalidatesTags: ["Category"],
    }),

    /** Every colour, by name. A bare array, not paged. */
    getColours: build.query<Colour[], void>({
      query: () => "/admin/colours",
      providesTags: ["Colour"],
    }),
    createColour: build.mutation<Colour, ColourInput>({
      query: (body) => ({ url: "/admin/colours", method: "POST", body }),
      invalidatesTags: (_result, error) => (error ? [] : COLOUR_TAGS),
    }),
    updateColour: build.mutation<Colour, { id: Id; changes: Partial<ColourInput> }>({
      query: ({ id, changes }) => ({ url: `/admin/colours/${id}`, method: "PATCH", body: changes }),
      invalidatesTags: (_result, error) => (error ? [] : COLOUR_TAGS),
    }),
    deleteColour: build.mutation<void, Id>({
      query: (id) => ({ url: `/admin/colours/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, error) => (error ? [] : COLOUR_TAGS),
    }),
  }),
});

export const {
  useGetCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useOrderCategoriesMutation,
  useGetColoursQuery,
  useCreateColourMutation,
  useUpdateColourMutation,
  useDeleteColourMutation,
} = catalogApi;
