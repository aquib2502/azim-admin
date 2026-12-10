import type { Metadata } from "next";
import { SectionList } from "@/features/cms/components/section-list";

export const metadata: Metadata = { title: "Home page" };

export default function HomeSectionsPage() {
  return <SectionList />;
}
