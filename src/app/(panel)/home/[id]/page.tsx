import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { EditSection } from "@/features/cms/components/section-screen";

export const metadata: Metadata = { title: "Edit section" };

export default function EditSectionPage({ params }: PageProps<"/home/[id]">) {
  return (
    // The id is only known at request time.
    <Suspense fallback={<ContentSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: PageProps<"/home/[id]">["params"] }) {
  const { id } = await params;
  return <EditSection id={id} />;
}
