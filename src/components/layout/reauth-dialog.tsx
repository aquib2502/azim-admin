"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { LoginForm } from "@/features/auth/login-form";
import { useLogout } from "@/features/auth/use-logout";
import { reloadPage } from "@/lib/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { sessionStarted } from "@/store/auth-slice";
import { retryUnauthorizedQueries } from "@/store/retry-unauthorized";
import { reauthCompleted } from "@/store/ui-slice";

/**
 * Opens over the current screen when the session ends mid-work (any 401 while logged in).
 * Nothing navigates and nothing unmounts, so a half-filled form keeps its values: log in here,
 * then press Save again. Failed loads are repeated on their own after logging in.
 *
 * If the session now belongs to a different admin (a different email typed here, or another tab
 * logged in as someone else), the page reloads instead: what is on screen and in the cache was the
 * earlier admin's, and nothing may be saved under the new one's name.
 */
export function ReauthDialog() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const open = useAppSelector((state) => state.ui.reauthRequired);
  const email = useAppSelector((state) => state.auth.user?.email);
  const { logout, isLoggingOut } = useLogout();
  const accountChanged = useAppSelector((state) => state.auth.accountChanged);

  useEffect(() => {
    if (accountChanged) reloadPage();
  }, [accountChanged]);

  return (
    <Dialog open={open}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="sm:max-w-sm"
      >
        <DialogHeader>
          <DialogTitle>Log in again</DialogTitle>
          <DialogDescription>
            Your session has ended. Log in to carry on; this page and anything you typed stay as they are.
          </DialogDescription>
        </DialogHeader>
        <LoginForm
          defaultEmail={email ?? ""}
          onSuccess={(session) => {
            // Already stored by the login request; stored again so the check below never races it.
            dispatch(sessionStarted(session));
            // A different admin: stay covered until the reload above takes over.
            if (store.getState().auth.accountChanged) return;
            dispatch(reauthCompleted());
            dispatch(retryUnauthorizedQueries());
          }}
        />
        <DialogFooter className="sm:justify-start">
          {/* Leaves this page, so unsaved typing is lost: the plain link is for when that is fine. */}
          <Button
            variant="link"
            className="h-auto px-0 text-muted-foreground hover:text-foreground"
            disabled={isLoggingOut}
            onClick={() => void logout()}
          >
            Use a different account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
