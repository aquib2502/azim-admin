"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Wordmark } from "@/components/layout/wordmark";
import { LoginForm } from "@/features/auth/login-form";
import { safeNext } from "@/lib/safe-next";
import { useAppDispatch } from "@/store";
import { baseApi } from "@/store/base-api";
import { reauthCompleted } from "@/store/ui-slice";

/** What the shop sells, from the owner's brief: set like the index page of a stock register. */
const RANGES = ["Islamic books", "Prayer caps", "Thobes", "Miswak", "Attar"];

export function LoginScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const next = safeNext(useSearchParams().get("next"));

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-1">
      <aside className="flex flex-col justify-between bg-neutral-950 px-6 py-6 text-white lg:px-12 lg:py-12">
        <Wordmark inverted />
        <div className="hidden lg:block">
          <p className="mb-4 text-sm text-white/60">Stock and website for</p>
          <ul className="border-t border-white/15">
            {RANGES.map((range) => (
              <li key={range} className="border-b border-white/15 py-3 text-2xl font-medium tracking-tight">
                {range}
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden text-xs text-white/50 lg:block">For shop staff only</p>
      </aside>

      <main className="flex justify-center px-6 pt-12 pb-16 sm:pt-[22vh]">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
          <p className="mt-1.5 mb-8 text-sm text-muted-foreground">
            Manage products, stock and the shop&apos;s website.
          </p>
          <LoginForm
            onSuccess={() => {
              // A new session starts with a clean slate: nothing cached from an earlier one.
              dispatch(baseApi.util.resetApiState());
              dispatch(reauthCompleted());
              router.replace(next);
            }}
          />
        </div>
      </main>
    </div>
  );
}
