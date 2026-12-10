import type { AdminUser, Id, Settings } from "@/lib/types";
import { baseApi } from "@/store/base-api";

/**
 * The two requests that carry a password are started with `track: false` (see the components), so
 * RTK Query keeps neither the password nor the request in the store.
 */
export const settingsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSettings: build.query<Settings, void>({
      query: () => "/admin/settings",
      providesTags: ["Settings"],
    }),
    /** Replaces them all. */
    saveSettings: build.mutation<Settings, Settings>({
      query: (body) => ({ url: "/admin/settings", method: "PUT", body }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(settingsApi.util.upsertQueryData("getSettings", undefined, data));
        } catch {
          // The form shows the failure.
        }
      },
      // The default low-stock figure changes which rows count as low.
      invalidatesTags: (_result, error) => (error ? [] : ["Inventory", "Dashboard"]),
    }),
    changePassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: "/admin/auth/password", method: "POST", body }),
    }),
    /** A bare array, oldest first. */
    getUsers: build.query<AdminUser[], void>({
      query: () => "/admin/users",
      providesTags: ["User"],
    }),
    createUser: build.mutation<AdminUser, { email: string; password: string }>({
      query: (body) => ({ url: "/admin/users", method: "POST", body }),
      invalidatesTags: (_result, error) => (error ? [] : ["User"]),
    }),
    deleteUser: build.mutation<void, Id>({
      query: (id) => ({ url: `/admin/users/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, error) => (error ? [] : ["User"]),
    }),
  }),
});

export const { useGetSettingsQuery, useSaveSettingsMutation, useGetUsersQuery, useDeleteUserMutation } = settingsApi;
