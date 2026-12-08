"use client";

import { Button } from "@/components/ui/button";
import { LoginForm } from "@/features/auth/login-form";
import { useLogout } from "@/features/auth/use-logout";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppDispatch, useAppSelector } from "@/store";
import { retryUnauthorizedQueries } from "@/store/retry-unauthorized";
import { reauthCompleted } from "@/store/ui-slice";

/**
 * Opens over the current screen when the session ends mid-work (any 401 while logged in).
 * Nothing navigates and nothing unmounts, so a half-filled form keeps its values: log in here,
 * then press Save again. Failed loads are repeated on their own after logging in.
 */
export function ReauthDialog() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.ui.reauthRequired);
  const email = useAppSelector((state) => state.auth.user?.email);
  const { logout, isLoggingOut } = useLogout();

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
          onSuccess={() => {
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
