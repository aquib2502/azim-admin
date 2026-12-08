"use client";

import { RotateCwIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useMeQuery } from "@/features/auth/api";
import { errorMessage } from "@/lib/errors";
import { useAppSelector } from "@/store";
import { ContentSkeleton } from "./content-skeleton";

/**
 * Shows the panel only to a logged-in admin. On load it asks GET /admin/auth/me (which also gives
 * the CSRF token). No session: off to /login, keeping the way back in `?next=`. Once someone is
 * logged in, a later 401 never comes here: ReauthDialog handles it over the page.
 *
 * The screen is always rendered (Next validates every segment for instant navigation), but stays
 * hidden and inert until the session is known, so nothing can be written without a CSRF token.
 * Its reads may start at once: with a live session cookie they succeed on their own.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const user = useAppSelector((state) => state.auth.user);
  const signedOut = useAppSelector((state) => state.auth.signedOut);
  const me = useMeQuery(undefined, { skip: signedOut || user !== null });
  const unauthenticated = !user && me.error !== undefined && "status" in me.error && me.error.status === 401;

  useEffect(() => {
    if (!unauthenticated) return;
    const query = searchParams.toString();
    const here = `${pathname}${query ? `?${query}` : ""}`;
    router.replace(here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`);
  }, [unauthenticated, pathname, searchParams, router]);

  const ready = user !== null;
  const waiting = signedOut || unauthenticated || me.isLoading || me.isUninitialized;

  return (
    <>
      {!ready && (waiting ? <ContentSkeleton /> : <LoadFailure error={me.error} retry={me.refetch} busy={me.isFetching} />)}
      <div hidden={!ready} inert={!ready}>
        {children}
      </div>
    </>
  );
}

function LoadFailure({ error, retry, busy }: { error: unknown; retry: () => unknown; busy: boolean }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-10">
      <h1 className="text-xl font-semibold tracking-tight">The panel could not load</h1>
      <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
      <Button variant="outline" onClick={() => void retry()} disabled={busy}>
        <RotateCwIcon aria-hidden />
        Try again
      </Button>
    </div>
  );
}
