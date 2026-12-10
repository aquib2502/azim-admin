import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { CategoryEditor } from "@/features/catalog/components/category-editor";

export const metadata: Metadata = { title: "Edit category" };

export default function EditCategoryPage({ params }: PageProps<"/categories/[id]">) {
  return (
    // The id is only known at request time.
    <Suspense fallback={<ContentSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: PageProps<"/categories/[id]">["params"] }) {
  const { id } = await params;
  return <CategoryEditor id={id} />;
}
