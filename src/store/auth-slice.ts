import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AdminUser, Session } from "@/lib/types";

/**
 * Held in memory only: a reload gets the user and token again from GET /admin/auth/me.
 * `signedOut` is set by logging out, so the panel stops asking who is logged in while it leaves.
 */
export type AuthState = { user: AdminUser | null; csrfToken: string | null; signedOut: boolean };

const initialState: AuthState = { user: null, csrfToken: null, signedOut: false };

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    sessionStarted: (_state, action: PayloadAction<Session>) => ({
      user: action.payload.user,
      csrfToken: action.payload.csrfToken,
      signedOut: false,
    }),
    sessionEnded: () => ({ ...initialState, signedOut: true }),
  },
});

export const { sessionStarted, sessionEnded } = authSlice.actions;
