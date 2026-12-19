"use client";

import { RotateCwIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { FormAlert } from "@/components/forms/form-alert";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";
import type { Settings } from "@/lib/types";
import { useGetSettingsQuery } from "../api";
import { AdminAccounts } from "./admin-accounts";
import { PasswordForm } from "./password-form";
import { ShopForm } from "./shop-form";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 border-t pt-8 first:border-t-0 first:pt-0">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function ShopDetails() {
  const [opened] = useState(() => Date.now());
  const query = useGetSettingsQuery(undefined, { refetchOnMountOrArgChange: true });
  const fresh = query.data !== undefined && (query.fulfilledTimeStamp ?? 0) >= opened;
  // Once shown the form stays: a cache dropped while the screen was hidden must not unmount the draft.
  const [shown, setShown] = useState<Settings | null>(null);
  // Kept at the latest copy, so falling back to it never puts an older one into a clean form.
  if (query.data && query.data !== shown && (shown !== null || fresh)) setShown(query.data);
  const settings = query.data ?? shown;

  if (shown && settings) return <ShopForm settings={settings} />;
  if (query.isError && !query.isFetching) {
    return (
      <div className="flex flex-col items-start gap-3">
        <FormAlert>{errorMessage(query.error)}</FormAlert>
        <Button variant="outline" onClick={() => void query.refetch()}>
          <RotateCwIcon aria-hidden />
          Try again
        </Button>
      </div>
    );
  }
  return <ContentSkeleton />;
}

export function SettingsScreen() {
  return (
    <>
      <PageHeader title="Settings" description="Your shop's details, your password, and who can use this panel." />
      <div className="flex max-w-3xl min-w-0 flex-col gap-8">
        <Part title="My shop">
          <ShopDetails />
        </Part>
        <Part title="Your password">
          <p className="text-sm text-muted-foreground">If you change it, other phones and computers are logged out.</p>
          <PasswordForm />
        </Part>
        <Part title="People who can log in">
          <AdminAccounts />
        </Part>
      </div>
    </>
  );
}
