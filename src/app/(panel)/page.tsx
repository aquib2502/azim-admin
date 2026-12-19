import type { Metadata } from "next";
import { Dashboard } from "@/features/analytics/components/dashboard";

export const metadata: Metadata = { title: "Today" };

export default function DashboardPage() {
  return <Dashboard />;
}
