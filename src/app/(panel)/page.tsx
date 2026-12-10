import type { Metadata } from "next";
import { Dashboard } from "@/features/analytics/components/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <Dashboard />;
}
