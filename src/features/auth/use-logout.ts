"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { useAppDispatch } from "@/store";
import { sessionEnded } from "@/store/auth-slice";
import { baseApi } from "@/store/base-api";
import { reauthCompleted } from "@/store/ui-slice";
import { useLogoutMutation } from "./api";

/** Ends the session on the server, forgets every cached response and goes to /login. */
export function useLogout() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [logout, { isLoading }] = useLogoutMutation();

  const run = useCallback(async () => {
    // A session that already ended cannot be ended again; leave either way.
    await logout().catch(() => undefined);
    dispatch(sessionEnded());
    dispatch(reauthCompleted());
    dispatch(baseApi.util.resetApiState());
    router.replace("/login");
  }, [dispatch, logout, router]);

  return { logout: run, isLoggingOut: isLoading };
}
