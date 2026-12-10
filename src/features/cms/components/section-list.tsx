"use client";

import { ArrowDownIcon, ArrowUpIcon, ExternalLinkIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { SECTION_TYPES, sectionLabel, sectionSummary } from "../section-values";
import { Note } from "./chosen-list";

export const DELETE_SECTION_DESCRIPTION =
  "Its words and choices are lost. Products, categories and pictures are kept. To hide it for a while, switch it off instead.";

function AddSection() {
  const [open, setOpen] = useState(false);
  useResetOnHide(() => setOpen(false));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon aria-hidden />
          Add section
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Add a section</DialogTitle>
          <DialogDescription>It goes at the bottom of the home page once you save it.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-lg border">
          {SECTION_TYPES.map((item) => (
            <li key={item.type}>
              <Link
                href={`/home/new/${item.type}`}
                className="flex flex-col gap-0.5 px-3 py-2.5 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted"
              >
                <span className="text-sm font-medium">{item.label}</span>
                <span className="text-sm text-muted-foreground">{item.about}</span>
              </Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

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
      header: "On site",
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
      // On phones, delete from the section's own screen.
      hideBelow: "sm",
      align: "right",
      cell: (section) => (
        <ConfirmButton
          variant="ghost"
          size="icon"
          aria-label={`Delete ${name(section)}`}
          title={`Delete the section ${name(section)}?`}
          description={DELETE_SECTION_DESCRIPTION}
          onConfirm={async () => {
            await remove(section.id).unwrap();
            toast("Section deleted");
          }}
        >
          <Trash2Icon aria-hidden />
        </ConfirmButton>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Home page"
        description="The website shows these from top to bottom."
        actions={
          <>
            <Button asChild variant="outline">
              <a href={STORE_URL} target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon aria-hidden />
                View store
              </a>
            </Button>
            <AddSection />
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
          emptyMessage="The home page has no sections yet. Add one with Add section."
        />
      </div>
    </>
  );
}
