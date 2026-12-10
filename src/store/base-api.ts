import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { errorCode } from "@/lib/errors";
import type { Session } from "@/lib/types";
import { sessionStarted, type AuthState } from "./auth-slice";
import { reauthRequired, type UiState } from "./ui-slice";

const API_PREFIX = "/api/v1";
const LOGIN_URL = "/admin/auth/login";
const ME_URL = "/admin/auth/me";

type State = { auth: AuthState; ui: UiState };

/** Absolute in the browser (and under jsdom), so the same code runs in tests. */
const apiUrl = (path: string) =>
  `${typeof window === "undefined" ? "" : window.location.origin}${API_PREFIX}${path}`;

const rawBaseQuery = fetchBaseQuery({
  credentials: "same-origin",
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as State).auth.csrfToken;
    // The API checks it on every write; sending it on reads too is harmless and keeps this simple.
    if (token) headers.set("x-csrf-token", token);
    return headers;
  },
});

/** Returned instead of sending a write once the session belongs to another admin. */
const ACCOUNT_CHANGED: FetchBaseQueryError = {
  status: "CUSTOM_ERROR",
  error: "ACCOUNT_CHANGED",
  data: {
    error: {
      code: "CSRF",
      message: "You are now logged in as someone else, so this was not saved. The page will reload.",
    },
  },
};

const toArgs = (args: string | FetchArgs): FetchArgs => (typeof args === "string" ? { url: args } : args);

/**
 * Every request goes through here:
 * - paths are relative to /api/v1 (`"/admin/products"`), which Next rewrites to the API;
 * - the session's CSRF token is sent as `x-csrf-token`;
 * - a write refused with 403 CSRF fetches a fresh token from /auth/me and is repeated once, but
 *   only if /auth/me still names the admin the write was first sent as (otherwise it would be
 *   recorded, in the stock ledger for one, under someone who never made it);
 * - once the session is known to belong to another admin (`auth.accountChanged`), no write is
 *   sent at all until the page has reloaded; reads still go through;
 * - a 401 while someone is logged in opens ReauthDialog over the current page. Nothing navigates,
 *   so whatever was typed stays where it is. A 401 from the login form itself is a wrong password.
 */
export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  const request = toArgs(args);
  const send = () => rawBaseQuery({ ...request, url: apiUrl(request.url) }, api, extraOptions);
  const auth = () => (api.getState() as State).auth;

  const method = (request.method ?? "GET").toUpperCase();
  const isWrite = method !== "GET" && method !== "HEAD";
  if (isWrite && auth().accountChanged) return { error: ACCOUNT_CHANGED };
  // Who this write is made as: a retry must be made as the same admin, whatever the store says later.
  const sentAs = auth().user?.id ?? null;

  let result = await send();

  if (result.error?.status === 403 && errorCode(result.error) === "CSRF" && isWrite) {
    const me = await rawBaseQuery({ url: apiUrl(ME_URL) }, api, extraOptions);
    if (me.data) {
      const session = me.data as Session;
      // A different admin sets `accountChanged`, and the page reloads (see ReauthDialog).
      api.dispatch(sessionStarted(session));
      if (sentAs !== null && session.user.id === sentAs && !auth().accountChanged) result = await send();
    } else if (me.error) {
      result = me;
    }
  }

  if (result.error?.status === 401 && request.url !== LOGIN_URL && (api.getState() as State).auth.user) {
    api.dispatch(reauthRequired());
  }
  return result;
};

/**
 * The one RTK Query API. Features add endpoints with `baseApi.injectEndpoints` in
 * `src/features/<feature>/api.ts` and use these tags for invalidation.
 */
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: [
    "Category",
    "Colour",
    "Product",
    "Media",
    "Inventory",
    "Ledger",
    "Section",
    "Page",
    "Settings",
    "Dashboard",
    "User",
  ],
  endpoints: () => ({}),
});
