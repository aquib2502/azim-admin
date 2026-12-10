import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { ProductEditor } from "@/features/catalog/components/product-editor";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    // The id is only known at request time.
    <Suspense fallback={<ContentSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: PageProps<"/products/[id]">["params"] }) {
  const { id } = await params;
  return <ProductEditor id={id} />;
}
