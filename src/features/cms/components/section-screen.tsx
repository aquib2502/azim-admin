"use client";

import { ArrowLeftIcon, RotateCwIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { GuardedLink } from "@/components/layout/leave-guard";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";
import type { HomeSection, Id } from "@/lib/types";
import {
  useDeleteSectionMutation,
  useGetSectionsQuery,
  useUpdateSectionMutation,
} from "../api";
import { SECTION_TYPES, sectionLabel, type SectionType } from "../section-values";
import { SectionEditor } from "./section-editor";
import { DELETE_SECTION_DESCRIPTION } from "./section-list";

function BackLink() {
  return (
    <GuardedLink
      href="/home"
      className="mb-2 inline-flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" aria-hidden />
      Home page
    </GuardedLink>
  );
}

const about = (type: SectionType) => SECTION_TYPES.find((item) => item.type === type)!.about;

/** /home/[id]. Keyed by `bfcacheId`: opened again it is read afresh, Back returns to what was typed. */
export function EditSection({ id }: { id: Id }) {
  const { bfcacheId } = useRouter();
  return <EditSectionForm key={`${id}-${bfcacheId}`} id={id} />;
}

function EditSectionForm({ id }: { id: Id }) {
  const router = useRouter();
  const [opened] = useState(() => Date.now());
  const query = useGetSectionsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [update] = useUpdateSectionMutation();
  const [remove] = useDeleteSectionMutation();
  const fresh = query.data !== undefined && (query.fulfilledTimeStamp ?? 0) >= opened;
  const found = query.data?.find((section) => section.id === id);
  // Once the form has been shown it stays, whatever the query does next: a cache dropped while the
  // screen was hidden must not unmount the draft.
  const [shown, setShown] = useState<HomeSection | null>(null);
  // Kept at the latest copy, so falling back to it never puts an older one into a clean form.
  if (found && found !== shown && (shown !== null || fresh)) setShown(found);
  const section = found ?? shown;

  if (!shown || !section) {
    if (query.isFetching || (!query.isError && !fresh)) return <ContentSkeleton />;
    return (
      <>
        <BackLink />
        <PageHeader title="Section" />
        {query.isError ? (
          <div className="flex flex-col items-start gap-3">
            <FormAlert>{errorMessage(query.error)}</FormAlert>
            <Button variant="outline" onClick={() => void query.refetch()}>
              <RotateCwIcon aria-hidden />
              Try again
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">This section no longer exists.</p>
        )}
      </>
    );
  }

  return (
    <>
      <BackLink />
      <PageHeader
        title={sectionLabel(section.type)}
        description={
          section.active
            ? about(section.type)
            : "Switched off, so the website does not show it. Switch it on from the Home page list."
        }
        actions={
          <ConfirmButton
            className="text-destructive hover:text-destructive"
            title="Delete this section?"
            description={DELETE_SECTION_DESCRIPTION}
            onConfirm={async () => {
              await remove(section.id).unwrap();
              toast("Section deleted");
              router.replace("/home");
            }}
          >
            <Trash2Icon aria-hidden />
            Delete section
          </ConfirmButton>
        }
      />
      <SectionEditor
        value={section}
        onSave={async (content, removed) => {
          const saved = await update({ id: section.id, changes: { content } }).unwrap();
          toast("Section saved", { description: removed.join(" ") || undefined });
          return saved.content;
        }}
      />
    </>
  );
}
