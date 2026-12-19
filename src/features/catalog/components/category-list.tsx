"use client";

import { ArrowDownIcon, ArrowUpIcon, ImageOffIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { MediaImage } from "@/features/media/components/media-image";
import { useClientPage } from "@/hooks/use-client-page";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { apiErrorOf, errorMessage } from "@/lib/errors";
import type { Category } from "@/lib/types";
import {
  useDeleteCategoryMutation,
  useGetCategoriesQuery,
  useOrderCategoriesMutation,
  useUpdateCategoryMutation,
} from "../api";
import { moveItem } from "../category-values";

export function CategoryList() {
  const { data, error, isLoading, refetch } = useGetCategoriesQuery();
  const [saveOrder, ordering] = useOrderCategoriesMutation();
  const [update, updating] = useUpdateCategoryMutation();
  const [remove] = useDeleteCategoryMutation();
  const { rows, total, page, pageSize, setPage } = useClientPage(data, 20);
  const [failure, setFailure] = useState<string | null>(null);
  useResetOnHide(() => setFailure(null));

  const move = async (category: Category, delta: -1 | 1) => {
    setFailure(null);
    const ids = (data ?? []).map((item) => item.id);
    try {
      await saveOrder(moveItem(ids, ids.indexOf(category.id), delta)).unwrap();
    } catch (refusal) {
      setFailure(
        apiErrorOf(refusal)?.fields?.ids
          ? "The categories had changed, so the order was not saved. Try again."
          : errorMessage(refusal),
      );
    }
  };

  const setActive = async (category: Category, active: boolean) => {
    setFailure(null);
    try {
      await update({ id: category.id, changes: { active } }).unwrap();
    } catch (refusal) {
      setFailure(`${category.name} was not changed. ${errorMessage(refusal)}`);
    }
  };

  const columns: Column<Category>[] = [
    {
      key: "name",
      header: "Category",
      className: "w-full whitespace-normal",
      cell: (category) => (
        <span className="flex items-center gap-3 py-0.5">
          <span className="hidden size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted min-[400px]:flex">
            {category.image ? (
              <MediaImage media={category.image} alt="" />
            ) : (
              <ImageOffIcon className="size-4 text-muted-foreground" aria-label="No picture" />
            )}
          </span>
          <Link href={`/categories/${category.id}`} className="min-w-0 font-medium break-words underline-offset-4 hover:underline">
            {category.name}
          </Link>
        </span>
      ),
    },
    {
      key: "sizes",
      header: "Size chart",
      hideBelow: "md",
      cell: (category) => (
        <span className="text-muted-foreground">
          {category.sizeGuide
            ? `${category.sizeGuide.rows.length} ${category.sizeGuide.rows.length === 1 ? "row" : "rows"}`
            : "None"}
        </span>
      ),
    },
    {
      key: "active",
      header: "On website",
      cell: (category) => (
        <Switch
          className="align-middle"
          checked={category.active}
          aria-label={`Show ${category.name} on the website`}
          disabled={updating.isLoading && updating.originalArgs?.id === category.id}
          onCheckedChange={(active) => void setActive(category, active)}
        />
      ),
    },
    {
      key: "order",
      header: "Order",
      cell: (category) => {
        const index = data?.findIndex((item) => item.id === category.id) ?? 0;
        return (
          <span className="flex gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label={`Move ${category.name} up`}
              disabled={ordering.isLoading || index <= 0}
              onClick={() => void move(category, -1)}
            >
              <ArrowUpIcon aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={`Move ${category.name} down`}
              disabled={ordering.isLoading || index >= total - 1}
              onClick={() => void move(category, 1)}
            >
              <ArrowDownIcon aria-hidden />
            </Button>
          </span>
        );
      },
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      // On phones, tap the name to edit or delete.
      hideBelow: "sm",
      align: "right",
      cell: (category) => (
        <span className="flex justify-end gap-1">
          <Button asChild variant="outline">
            <Link href={`/categories/${category.id}`} aria-label={`Edit ${category.name}`}>
              <PencilIcon aria-hidden />
              Edit
            </Link>
          </Button>
        <ConfirmButton
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label={`Delete ${category.name}`}
          title={`Delete the category ${category.name}?`}
          description="It cannot be brought back. A category with products cannot be deleted; switch it off to hide it."
          onConfirm={async () => {
            await remove(category.id).unwrap();
            toast("Category deleted");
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
        title="Categories"
        description="The groups your products are sorted into. Your website shows them in this order."
        actions={
          <Button asChild>
            <Link href="/categories/new">
              <PlusIcon aria-hidden />
              Add category
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-3">
        {failure && <FormAlert>{failure}</FormAlert>}
        <DataTable
          caption="Categories"
          columns={columns}
          data={rows}
          getRowId={(category) => category.id}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          emptyMessage="No categories yet. Add one with Add category."
        />
      </div>
    </>
  );
}
