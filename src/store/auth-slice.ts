import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AdminUser, Session } from "@/lib/types";

/**
 * Held in memory only: a reload gets the user and token again from GET /admin/auth/me.
 * `signedOut` is set by logging out, so the panel stops asking who is logged in while it leaves.
 *
 * `accountChanged` is set when a new session names a different admin than the one this tab was
 * working as (ReauthDialog's email is editable; another tab may have logged in as someone else).
 * Everything on screen and in the cache belongs to the earlier admin, so nothing may be carried on
 * or repeated under the new one: ReauthDialog reloads the page when it sees this.
 */
export type AuthState = {
  user: AdminUser | null;
  csrfToken: string | null;
  signedOut: boolean;
  accountChanged: boolean;
};

const initialState: AuthState = { user: null, csrfToken: null, signedOut: false, accountChanged: false };

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    sessionStarted: (state, action: PayloadAction<Session>) => ({
      user: action.payload.user,
      csrfToken: action.payload.csrfToken,
      signedOut: false,
      accountChanged: state.accountChanged || (state.user !== null && state.user.id !== action.payload.user.id),
    }),
    sessionEnded: () => ({ ...initialState, signedOut: true }),
  },
});

export const { sessionStarted, sessionEnded } = authSlice.actions;
