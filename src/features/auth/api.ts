import type { Session } from "@/lib/types";
import { sessionStarted } from "@/store/auth-slice";
import { baseApi } from "@/store/base-api";

export type LoginInput = { email: string; password: string };
export type ChangePasswordInput = { currentPassword: string; newPassword: string };

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** 401 UNAUTHENTICATED: wrong email or password. 429 RATE_LIMITED after repeated failures. */
    login: build.mutation<Session, LoginInput>({
      query: (body) => ({ url: "/admin/auth/login", method: "POST", body }),
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(sessionStarted(data));
      },
    }),
    /** Who is logged in, and the CSRF token for this session. */
    me: build.query<Session, void>({
      query: () => "/admin/auth/me",
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(sessionStarted(data));
      },
    }),
    logout: build.mutation<void, void>({
      query: () => ({ url: "/admin/auth/logout", method: "POST" }),
    }),
  }),
});

export const { useLoginMutation, useMeQuery, useLogoutMutation } = authApi;
