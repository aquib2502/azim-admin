"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store";

/** The parts of the Navigation API used here; not every browser has it, and TypeScript's DOM types may not. */
type NavigateEvent = Event & { navigationType?: string; destination?: { key?: string } };
type BrowserNavigation = EventTarget & { traverseTo?: (key: string) => unknown };
const browserNavigation = () =>
  (typeof window === "undefined" ? undefined : (window as Window & { navigation?: BrowserNavigation }).navigation);

type LeaveGuard = {
  /** True while the screen on view holds unsaved changes. */
  blocking: boolean;
  /**
   * Runs `leave` at once when nothing is unsaved. Otherwise asks first; `leave` then runs only if
   * the admin chooses to leave without saving.
   */
  requestLeave: (leave: () => void) => void;
  /** Used by useUnsavedChanges; returns the cleanup. */
  register: () => () => void;
};

const LeaveGuardContext = createContext<LeaveGuard>({
  blocking: false,
  requestLeave: (leave) => leave(),
  register: () => () => {},
});

export const useLeaveGuard = () => useContext(LeaveGuardContext);

/**
 * Warns before unsaved changes are lost: links in the panel (through GuardedLink or requestLeave),
 * the browser's Back and Forward (where the browser lets a page ask, through the Navigation API),
 * and closing or reloading the tab (the browser's own question).
 *
 * It never holds up a reload or a move to /login that the panel itself makes because the session
 * now belongs to another admin, or because the admin logged out: ReauthDialog and useLogout set
 * `auth.accountChanged` or `auth.signedOut` before they leave.
 */
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const store = useAppStore();
  const [guards, setGuards] = useState(0);
  const [pending, setPending] = useState<(() => void) | null>(null);
  /** A traversal the admin already agreed to. */
  const allowed = useRef<string | null>(null);
  const blocking = guards > 0;

  const register = useCallback(() => {
    setGuards((count) => count + 1);
    return () => setGuards((count) => count - 1);
  }, []);

  const requestLeave = useCallback(
    (leave: () => void) => {
      if (blocking) setPending(() => leave);
      else leave();
    },
    [blocking],
  );

  useEffect(() => {
    if (!blocking) return;
    const forcedOut = () => {
      const { auth } = store.getState();
      return auth.accountChanged || auth.signedOut;
    };

    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (forcedOut()) return;
      event.preventDefault();
      // Older browsers ask only when this is set.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);

    const navigation = browserNavigation();
    const navigate = (event: NavigateEvent) => {
      // Push, replace and reload are covered by the links and by beforeunload.
      if (event.navigationType !== "traverse" || !event.cancelable || forcedOut()) return;
      const key = event.destination?.key;
      if (key && allowed.current === key) {
        allowed.current = null;
        return;
      }
      event.preventDefault();
      if (!key || !navigation?.traverseTo) return;
      setPending(() => () => {
        allowed.current = key;
        navigation.traverseTo?.(key);
      });
    };
    navigation?.addEventListener("navigate", navigate);

    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      navigation?.removeEventListener("navigate", navigate);
    };
  }, [blocking, store]);

  const value = useMemo(() => ({ blocking, requestLeave, register }), [blocking, requestLeave, register]);

  return (
    <LeaveGuardContext.Provider value={value}>
      {children}
      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              The changes on this screen have not been saved. If you leave now, they are lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                const leave = pending;
                setPending(null);
                leave?.();
              }}
            >
              Leave without saving
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </LeaveGuardContext.Provider>
  );
}

/**
 * Marks the screen as holding unsaved changes while `dirty` is true. A screen hidden by Next's
 * <Activity> runs its layout effect cleanups, so only the screen on view guards anything.
 */
export function useUnsavedChanges(dirty: boolean) {
  const { register } = useLeaveGuard();
  useLayoutEffect(() => (dirty ? register() : undefined), [dirty, register]);
}

/** A next/link that asks before leaving unsaved changes. */
export function GuardedLink({ replace, href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const router = useRouter();
  const { blocking, requestLeave } = useLeaveGuard();
  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      onNavigate={(event) => {
        if (!blocking) return;
        event.preventDefault();
        requestLeave(() => (replace ? router.replace(href) : router.push(href)));
      }}
    />
  );
}
