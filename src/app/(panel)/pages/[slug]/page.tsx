import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { PageEditor } from "@/features/cms/components/page-editor";
import { PAGES } from "@/features/cms/page-slugs";

export const metadata: Metadata = { title: "Edit page" };

export default function EditPagePage({ params }: PageProps<"/pages/[slug]">) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: PageProps<"/pages/[slug]">["params"] }) {
  const { slug } = await params;
  const page = PAGES.find((item) => item.slug === slug);
  if (!page) notFound();
  return <PageEditor slug={page.slug} />;
}
