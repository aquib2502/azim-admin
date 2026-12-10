import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { NewSection } from "@/features/cms/components/section-screen";
import { isSectionType } from "@/features/cms/section-values";

export const metadata: Metadata = { title: "New section" };

export default function NewSectionPage({ params }: PageProps<"/home/new/[type]">) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: PageProps<"/home/new/[type]">["params"] }) {
  const { type } = await params;
  if (!isSectionType(type)) notFound();
  return <NewSection type={type} />;
}
