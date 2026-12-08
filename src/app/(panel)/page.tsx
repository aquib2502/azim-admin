import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Dashboard" };

/** Placeholder until task A6 builds the dashboard. */
export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="rounded-lg border px-4 py-10 text-center text-sm text-muted-foreground">
        Stock figures, low and sold-out items and recent changes will appear here.
      </div>
    </>
  );
}
