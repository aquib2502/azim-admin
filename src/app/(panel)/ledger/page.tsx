import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { LedgerScreen } from "@/features/inventory/components/ledger-screen";

export const metadata: Metadata = { title: "Stock history" };

export default function LedgerPage() {
  return (
    // The filters in the address are only known in the browser.
    <Suspense fallback={<ContentSkeleton />}>
      <LedgerScreen />
    </Suspense>
  );
}
