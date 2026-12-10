import type { Metadata } from "next";
import { PageList } from "@/features/cms/components/page-list";

export const metadata: Metadata = { title: "Pages" };

export default function PagesPage() {
  return <PageList />;
}
