"use client";

import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useClientPage } from "@/hooks/use-client-page";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import type { Colour } from "@/lib/types";
import { useDeleteColourMutation, useGetColoursQuery } from "../api";
import { ColourForm } from "./colour-form";
import { ColourSwatch } from "./colour-swatch";

export function ColourList() {
  const { data, error, isLoading, refetch } = useGetColoursQuery();
  const [remove] = useDeleteColourMutation();
  const { rows, total, page, pageSize, setPage } = useClientPage(data, 20);
  /** The colour being edited, "new", or no dialog. */
  const [editing, setEditing] = useState<Colour | "new" | null>(null);
  useResetOnHide(() => setEditing(null));

  const columns: Column<Colour>[] = [
    {
      key: "name",
      header: "Colour",
      className: "whitespace-normal",
      cell: (colour) => (
        <span className="flex items-center gap-3">
          <ColourSwatch hex={colour.hex} />
          <span className="min-w-0 font-medium break-words">{colour.name}</span>
        </span>
      ),
    },
    { key: "hex", header: "Code", cell: (colour) => <span className="font-mono text-xs">{colour.hex}</span> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-px",
      cell: (colour) => (
        <span className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" aria-label={`Edit ${colour.name}`} onClick={() => setEditing(colour)}>
            <PencilIcon aria-hidden />
          </Button>
          <ConfirmButton
            variant="ghost"
            size="icon"
            aria-label={`Delete ${colour.name}`}
            title={`Delete the colour ${colour.name}?`}
            description="Pictures marked with this colour stay, without it. A colour used by a product cannot be deleted."
            onConfirm={async () => {
              await remove(colour.id).unwrap();
              toast("Colour deleted");
            }}
          >
            <Trash2Icon aria-hidden />
          </ConfirmButton>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Colours"
        description="Used for product options and to match pictures to them."
        actions={
          <Button onClick={() => setEditing("new")}>
            <PlusIcon aria-hidden />
            New colour
          </Button>
        }
      />
      <DataTable
        caption="Colours"
        columns={columns}
        data={rows}
        getRowId={(colour) => colour.id}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        emptyMessage="No colours yet. Add one with New colour."
      />
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing !== null && <ColourForm colour={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
