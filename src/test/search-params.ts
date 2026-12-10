import { useMemo, useSyncExternalStore } from "react";

/**
 * `useSearchParams` for tests, following `window.history` as Next's router does:
 * vi.mock("next/navigation", async () => ({ useSearchParams: (await import("@/test/search-params")).useSearchParams }))
 */
const listeners = new Set<() => void>();
const replace = window.history.replaceState.bind(window.history);
window.history.replaceState = (...args: Parameters<History["replaceState"]>) => {
  replace(...args);
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useSearchParams() {
  const search = useSyncExternalStore(subscribe, () => window.location.search);
  return useMemo(() => new URLSearchParams(search), [search]);
}
