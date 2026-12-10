import { useLayoutEffect, useRef } from "react";

/**
 * Next keeps a screen that was left mounted but hidden (<Activity>). Hiding it runs layout effect
 * cleanups, so use this to close dialogs: coming back must not find one still open.
 */
export function useResetOnHide(reset: () => void) {
  const latest = useRef(reset);
  useLayoutEffect(() => {
    latest.current = reset;
  });
  useLayoutEffect(() => () => latest.current(), []);
}
