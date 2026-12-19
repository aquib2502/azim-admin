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
import { errorCode, errorMessage } from "@/lib/errors";
import type { Id, Product } from "@/lib/types";
import { useDeleteProductMutation, useGetProductQuery } from "../product-api";
import { ProductForm } from "./product-form";

function BackLink() {
  return (
    <GuardedLink
      href="/products"
      className="mb-2 inline-flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" aria-hidden />
      Products
    </GuardedLink>
  );
}

/**
 * The screens at /products/new and /products/[id]. Keyed by `bfcacheId`: opening the screen again
 * (a link, not Back) starts afresh and reads the product again; Back returns to what was typed.
 */
export function ProductEditor({ id }: { id?: Id }) {
  const { bfcacheId } = useRouter();
  return id === undefined ? <NewProduct key={bfcacheId} /> : <EditProduct key={bfcacheId} id={id} />;
}

function NewProduct() {
  return (
    <>
      <BackLink />
      <PageHeader title="Add a product" />
      <ProductForm />
    </>
  );
}

function EditProduct({ id }: { id: Id }) {
  const router = useRouter();
  // Only a copy read after opening counts: a cached one may be older than the product.
  const [opened] = useState(() => Date.now());
  const query = useGetProductQuery(id, { refetchOnMountOrArgChange: true });
  const [remove] = useDeleteProductMutation();
  const fresh = query.data !== undefined && (query.fulfilledTimeStamp ?? 0) >= opened;
  // Once the form has been shown it stays, whatever the query does next: a screen hidden by <Activity>
  // for over a minute loses its cache entry, and the read that follows must not unmount the draft.
  const [shown, setShown] = useState<Product | null>(null);
  if (fresh && shown === null) setShown(query.data ?? null);
  const product = query.data ?? shown;

  if (!shown || !product) {
    if (query.isFetching || !query.isError) return <ContentSkeleton />;
    return (
      <>
        <BackLink />
        <PageHeader title="Product" />
        {errorCode(query.error) === "NOT_FOUND" ? (
          <p className="text-sm text-muted-foreground">This product no longer exists.</p>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <FormAlert>{errorMessage(query.error)}</FormAlert>
            <Button variant="outline" onClick={() => void query.refetch()}>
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
        title={product.title}
        actions={
          <ConfirmButton
            className="text-destructive hover:text-destructive"
            title={`Delete the product ${product.title}?`}
            description="It cannot be brought back. A product with stock history cannot be deleted; switch off “Show on my website” to hide it."
            onConfirm={async () => {
              await remove(product.id).unwrap();
              toast("Product deleted");
              router.replace("/products");
            }}
          >
            <Trash2Icon aria-hidden />
            Delete product
          </ConfirmButton>
        }
      />
      <ProductForm product={product} />
    </>
  );
}
