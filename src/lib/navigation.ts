/**
 * Full document loads, for when everything held in this tab must go: the Redux store, cached
 * responses, and screens Next keeps alive in <Activity> (with `cacheComponents`, a route left by
 * `router.replace` keeps its state, typed passwords included). Kept apart so tests can mock them.
 */

/** Loads `path` as a new document, replacing the current history entry. */
export function leaveTo(path: string) {
  window.location.replace(path);
}

/** Loads the current page again from scratch. */
export function reloadPage() {
  window.location.reload();
}
