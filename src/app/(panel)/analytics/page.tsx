import type { Metadata } from "next";
import { AnalyticsScreen } from "@/features/analytics/components/analytics-screen";

export const metadata: Metadata = { title: "Reports" };

export default function AnalyticsPage() {
  return <AnalyticsScreen />;
}
