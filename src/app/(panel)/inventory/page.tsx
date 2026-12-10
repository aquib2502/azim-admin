import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { InventoryList } from "@/features/inventory/components/inventory-list";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    // The filters in the address are only known in the browser.
    <Suspense fallback={<ContentSkeleton />}>
      <InventoryList />
    </Suspense>
  );
}
