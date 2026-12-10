import type { Metadata } from "next";
import { CategoryEditor } from "@/features/catalog/components/category-editor";

export const metadata: Metadata = { title: "New category" };

export default function NewCategoryPage() {
  return <CategoryEditor />;
}
