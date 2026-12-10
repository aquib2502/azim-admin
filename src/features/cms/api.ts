import type { HomeSection, Id, Page, SectionContent } from "@/lib/types";
import { baseApi } from "@/store/base-api";

type SectionChanges = { content?: SectionContent["content"]; active?: boolean };

export const cmsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every home page section in website order. A bare array. */
    getSections: build.query<HomeSection[], void>({
      query: () => "/admin/sections",
      providesTags: ["Section"],
    }),
    /** A new section goes last. */
    createSection: build.mutation<HomeSection, SectionContent & { active: boolean }>({
      query: (body) => ({ url: "/admin/sections", method: "POST", body }),
      invalidatesTags: (_result, error) => (error ? [] : ["Section"]),
    }),
    /** `content`, when sent, replaces the old content whole. */
    updateSection: build.mutation<HomeSection, { id: Id; changes: SectionChanges }>({
      query: ({ id, changes }) => ({ url: `/admin/sections/${id}`, method: "PATCH", body: changes }),
      async onQueryStarted({ id, changes }, { dispatch, queryFulfilled }) {
        const patch = (apply: (section: HomeSection) => HomeSection) =>
          dispatch(
            cmsApi.util.updateQueryData("getSections", undefined, (list) => {
              const index = list.findIndex((section) => section.id === id);
              if (index >= 0) list[index] = apply(list[index]);
            }),
          );
        // The list's switch moves at once and goes back if refused.
        const switched =
          changes.active === undefined ? null : patch((section) => ({ ...section, active: changes.active! }));
        try {
          const { data } = await queryFulfilled;
          patch(() => data);
        } catch {
          switched?.undo();
        }
      },
      invalidatesTags: (_result, error) => (error ? [] : ["Section"]),
    }),
    deleteSection: build.mutation<void, Id>({
      query: (id) => ({ url: `/admin/sections/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, error) => (error ? [] : ["Section"]),
    }),
    /** `ids` must name every section once. The list moves at once and goes back if refused. */
    orderSections: build.mutation<void, Id[]>({
      query: (ids) => ({ url: "/admin/sections/order", method: "PUT", body: { ids } }),
      async onQueryStarted(ids, { dispatch, queryFulfilled }) {
        const moved = dispatch(
          cmsApi.util.updateQueryData("getSections", undefined, (list) => {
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
      invalidatesTags: ["Section"],
    }),

    /** The seven pages. A bare array. */
    getPages: build.query<Page[], void>({
      query: () => "/admin/pages",
      providesTags: ["Page"],
    }),
    /** Replaces the page. */
    savePage: build.mutation<Page, Page>({
      query: ({ slug, title, body, active }) => ({
        url: `/admin/pages/${slug}`,
        method: "PUT",
        body: { title, body, active },
      }),
      async onQueryStarted({ slug }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            cmsApi.util.updateQueryData("getPages", undefined, (list) => {
              const index = list.findIndex((page) => page.slug === slug);
              if (index >= 0) list[index] = data;
            }),
          );
        } catch {
          // The form shows the failure.
        }
      },
      invalidatesTags: (_result, error) => (error ? [] : ["Page"]),
    }),
  }),
});

export const {
  useGetSectionsQuery,
  useCreateSectionMutation,
  useUpdateSectionMutation,
  useDeleteSectionMutation,
  useOrderSectionsMutation,
  useGetPagesQuery,
  useSavePageMutation,
} = cmsApi;
