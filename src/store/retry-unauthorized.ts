import type { AppDispatch, RootState } from "./index";
import { baseApi } from "./base-api";

type Initiate = (arg: unknown, options: { subscribe: boolean; forceRefetch: boolean }) => unknown;

/**
 * After logging in again, repeats every query that failed with 401, so the screen fills in
 * without a reload and without touching the forms on it. Writes are not repeated: the admin
 * presses Save again, which is safe because the form still holds what was typed.
 * Nothing is repeated if a different admin logged in: the page reloads instead.
 */
export const retryUnauthorizedQueries = () => (dispatch: AppDispatch, getState: () => RootState) => {
  if (getState().auth.accountChanged) return;
  const queries = getState()[baseApi.reducerPath].queries;
  const endpoints = baseApi.endpoints as unknown as Record<string, { initiate: Initiate } | undefined>;
  for (const query of Object.values(queries)) {
    if (query?.status !== "rejected" || (query.error as { status?: unknown } | undefined)?.status !== 401) continue;
    const endpoint = endpoints[query.endpointName];
    if (endpoint) dispatch(endpoint.initiate(query.originalArgs, { subscribe: false, forceRefetch: true }) as never);
  }
};
