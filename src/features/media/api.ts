import type { Id, Media } from "@/lib/types";
import { baseApi } from "@/store/base-api";

export const mediaApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Every image, newest first. A bare array, not paged. */
    getMedia: build.query<Media[], void>({
      query: () => "/admin/media",
      providesTags: ["Media"],
    }),
    /** One file per request. Check it with `checkImageFile` first. */
    uploadMedia: build.mutation<Media, File>({
      query: (file) => {
        const body = new FormData();
        body.append("alt", "");
        body.append("file", file);
        return { url: "/admin/media", method: "POST", body };
      },
      // Shown at once, so a picker can mark the new image before the list is read again.
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            mediaApi.util.updateQueryData("getMedia", undefined, (list) => {
              if (!list.some((item) => item.id === data.id)) list.unshift(data);
            }),
          );
        } catch {
          // The caller shows the failure.
        }
      },
      invalidatesTags: ["Media"],
    }),
    updateMedia: build.mutation<Media, { id: Id; alt: string }>({
      query: ({ id, alt }) => ({ url: `/admin/media/${id}`, method: "PATCH", body: { alt } }),
      // Categories and products carry a copy of the description.
      invalidatesTags: ["Media", "Category", "Product"],
    }),
    deleteMedia: build.mutation<void, Id>({
      query: (id) => ({ url: `/admin/media/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, error) => (error ? [] : ["Media"]),
    }),
  }),
});

export const { useGetMediaQuery, useUploadMediaMutation, useUpdateMediaMutation, useDeleteMediaMutation } = mediaApi;
