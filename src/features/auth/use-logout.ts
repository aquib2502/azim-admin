"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errors";
import { leaveTo } from "@/lib/navigation";
import { useAppDispatch } from "@/store";
import { sessionEnded } from "@/store/auth-slice";
import { baseApi } from "@/store/base-api";
import { reauthCompleted } from "@/store/ui-slice";
import { useLogoutMutation } from "./api";

/**
 * Ends the session on the server, then leaves for /login with a full page load, so nothing from
 * this session (cached data, screens kept alive by Next, typed values) survives in the tab.
 * If the server could not end the session, the admin stays where they are and is told so:
 * leaving would only pretend they had logged out. A 401 means it had already ended.
 */
export function useLogout() {
  const dispatch = useAppDispatch();
  const [logout, { isLoading }] = useLogoutMutation();

  const run = useCallback(async () => {
    const result = await logout();
    if (result.error && !("status" in result.error && result.error.status === 401)) {
      // One message however often it is pressed.
      toast.error(`Could not log out. ${errorMessage(result.error)}`, { id: "logout-failed" });
      return false;
    }
    dispatch(sessionEnded());
    // A 401 here also opened ReauthDialog; close it rather than flash it while the page unloads.
    dispatch(reauthCompleted());
    dispatch(baseApi.util.resetApiState());
    leaveTo("/login");
    return true;
  }, [dispatch, logout]);

  return { logout: run, isLoggingOut: isLoading };
}
