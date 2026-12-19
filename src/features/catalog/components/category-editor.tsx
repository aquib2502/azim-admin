"use client";

import { ArrowLeftIcon, RotateCwIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";
import type { Id } from "@/lib/types";
import { useDeleteCategoryMutation, useGetCategoriesQuery } from "../api";
import { CategoryForm } from "./category-form";

function BackLink() {
  return (
    <Link
      href="/categories"
      className="mb-2 inline-flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" aria-hidden />
      Categories
    </Link>
  );
}

/**
 * The screens at /categories/new and /categories/[id].
 * The form is keyed by `bfcacheId`: opening the screen again starts afresh, while the browser's
 * Back button returns to what was being typed.
 */
export function CategoryEditor({ id }: { id?: Id }) {
  const router = useRouter();
  const { data, error, isLoading, refetch } = useGetCategoriesQuery(undefined, { skip: id === undefined });
  const [remove] = useDeleteCategoryMutation();

  if (id === undefined) {
    return (
      <>
        <BackLink />
        <PageHeader title="Add a category" />
        <CategoryForm key={router.bfcacheId} />
      </>
    );
  }

  if (isLoading) return <ContentSkeleton />;

  const category = data?.find((item) => item.id === id);
  if (!category) {
    return (
      <>
        <BackLink />
        <PageHeader title="Category" />
        {data ? (
          <p className="text-sm text-muted-foreground">This category no longer exists.</p>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <FormAlert>{errorMessage(error)}</FormAlert>
            <Button variant="outline" onClick={() => void refetch()}>
              <RotateCwIcon aria-hidden />
              Try again
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <BackLink />
      <PageHeader
        title={category.name}
        actions={
          <ConfirmButton
            className="text-destructive hover:text-destructive"
            title={`Delete the category ${category.name}?`}
            description="It cannot be brought back. A category with products cannot be deleted; switch it off to hide it from your website."
            onConfirm={async () => {
              await remove(category.id).unwrap();
              toast("Category deleted");
              router.replace("/categories");
            }}
          >
            <Trash2Icon aria-hidden />
            Delete category
          </ConfirmButton>
        }
      />
      <CategoryForm key={router.bfcacheId} category={category} />
    </>
  );
}
