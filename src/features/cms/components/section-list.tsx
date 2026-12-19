"use client";

import { ArrowDownIcon, ArrowUpIcon, ExternalLinkIcon, PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { moveItem } from "@/features/catalog/category-values";
import { useClientPage } from "@/hooks/use-client-page";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { apiErrorOf, errorMessage } from "@/lib/errors";
import { STORE_URL } from "@/lib/store-url";
import type { HomeSection } from "@/lib/types";
import {
  useDeleteSectionMutation,
  useGetSectionsQuery,
  useOrderSectionsMutation,
  useUpdateSectionMutation,
} from "../api";
import { sectionLabel, sectionSummary } from "../section-values";
import { Note } from "./chosen-list";

export const DELETE_SECTION_DESCRIPTION =
  "Its words and choices are lost. Products, categories and pictures are kept. To hide it for a while, switch it off instead.";

export function SectionList() {
  const { data, error, isLoading, refetch } = useGetSectionsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [saveOrder, ordering] = useOrderSectionsMutation();
  const [update, updating] = useUpdateSectionMutation();
  const [remove] = useDeleteSectionMutation();
  const { rows, total, page, pageSize, setPage } = useClientPage(data, 20);
  const [failure, setFailure] = useState<string | null>(null);
  useResetOnHide(() => setFailure(null));

  const name = (section: HomeSection) => sectionSummary(section).title || sectionLabel(section.type);
  const indexOf = (section: HomeSection) => data?.findIndex((item) => item.id === section.id) ?? 0;

  const move = async (section: HomeSection, delta: -1 | 1) => {
    setFailure(null);
    const ids = (data ?? []).map((item) => item.id);
    try {
      await saveOrder(moveItem(ids, ids.indexOf(section.id), delta)).unwrap();
    } catch (refusal) {
      setFailure(
        apiErrorOf(refusal)?.fields?.ids
          ? "The sections had changed, so the order was not saved. Try again."
          : errorMessage(refusal),
      );
    }
  };

  const setActive = async (section: HomeSection, active: boolean) => {
    setFailure(null);
    try {
      await update({ id: section.id, changes: { active } }).unwrap();
    } catch (refusal) {
      setFailure(`${name(section)} was not changed. ${errorMessage(refusal)}`);
    }
  };

  const columns: Column<HomeSection>[] = [
    {
      key: "section",
      header: "Section",
      className: "w-full whitespace-normal",
      cell: (section) => {
        const { title, detail, skipped } = sectionSummary(section);
        return (
          <span className="flex gap-3 py-1">
            <span className="hidden w-5 shrink-0 text-right text-muted-foreground sm:block">{indexOf(section) + 1}</span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <Link href={`/home/${section.id}`} className="font-medium break-words underline-offset-4 hover:underline">
                {title || sectionLabel(section.type)}
              </Link>
              <span className="text-sm text-muted-foreground">
                {[sectionLabel(section.type), detail].filter(Boolean).join(" · ")}
              </span>
              {skipped && <Note>{skipped}</Note>}
            </span>
          </span>
        );
      },
    },
    {
      key: "active",
      header: "On website",
      cell: (section) => (
        <Switch
          className="align-middle"
          checked={section.active}
          aria-label={`Show ${name(section)} on the website`}
          disabled={updating.isLoading && updating.originalArgs?.id === section.id}
          onCheckedChange={(active) => void setActive(section, active)}
        />
      ),
    },
    {
      key: "order",
      header: "Order",
      cell: (section) => (
        // One above the other on phones, so the section's name keeps its width.
        <span className="flex flex-col gap-2 py-1 sm:flex-row sm:gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label={`Move ${name(section)} up`}
            disabled={ordering.isLoading || indexOf(section) <= 0}
            onClick={() => void move(section, -1)}
          >
            <ArrowUpIcon aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={`Move ${name(section)} down`}
            disabled={ordering.isLoading || indexOf(section) >= total - 1}
            onClick={() => void move(section, 1)}
          >
            <ArrowDownIcon aria-hidden />
          </Button>
        </span>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      // On phones, tap the name to edit or delete.
      hideBelow: "sm",
      align: "right",
      cell: (section) => (
        <span className="flex justify-end gap-1">
          <Button asChild variant="outline">
            <Link href={`/home/${section.id}`} aria-label={`Edit ${name(section)}`}>
              <PencilIcon aria-hidden />
              Edit
            </Link>
          </Button>
        <ConfirmButton
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label={`Delete ${name(section)}`}
          title={`Delete the section ${name(section)}?`}
          description={DELETE_SECTION_DESCRIPTION}
          onConfirm={async () => {
            await remove(section.id).unwrap();
            toast("Section deleted");
          }}
        >
          <Trash2Icon aria-hidden />
          Delete
        </ConfirmButton>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Home page"
        description="The front page of your website, shown from top to bottom."
        actions={
          <>
            <Button asChild variant="outline">
              <a href={STORE_URL} target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon aria-hidden />
                See my website
              </a>
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-3">
        {failure && <FormAlert>{failure}</FormAlert>}
        <DataTable
          caption="Home page sections"
          columns={columns}
          data={rows}
          getRowId={(section) => section.id}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          emptyMessage="The home page has no sections yet."
        />
      </div>
    </>
  );
}
