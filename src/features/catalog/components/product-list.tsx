"use client";

import { ImageOffIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { MediaImage } from "@/features/media/components/media-image";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { errorMessage } from "@/lib/errors";
import type { Product } from "@/lib/types";
import { useGetCategoriesQuery } from "../api";
import {
  PRODUCT_PAGE_SIZE,
  useDeleteProductMutation,
  useGetProductsQuery,
  useSetProductActiveMutation,
} from "../product-api";
import { priceSummary } from "../product-values";

type Shown = "all" | "true" | "false";

/** Waits for typing to pause before searching. */
function useSettled(value: string, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export function ProductList() {
  const id = useId();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [shown, setShown] = useState<Shown>("all");
  const q = useSettled(search.trim());
  // A new search or filter starts from its first page.
  const filters = JSON.stringify([q, categoryId, shown]);
  const [paging, setPaging] = useState({ filters, page: 1 });
  const page = paging.filters === filters ? paging.page : 1;
  const setPage = (next: number) => setPaging({ filters, page: next });
  const filtered = q !== "" || categoryId !== "" || shown !== "all";

  const categories = useGetCategoriesQuery();
  const products = useGetProductsQuery({
    page,
    q: q || undefined,
    categoryId: categoryId || undefined,
    active: shown === "all" ? undefined : shown === "true",
  });
  const [setActive, switching] = useSetProductActiveMutation();
  const [remove] = useDeleteProductMutation();
  const [failure, setFailure] = useState<string | null>(null);
  useResetOnHide(() => setFailure(null));

  const categoryName = (product: Product) =>
    categories.data?.find((category) => category.id === product.categoryId)?.name ?? "";

  const toggle = async (product: Product, active: boolean) => {
    setFailure(null);
    try {
      await setActive({ id: product.id, active }).unwrap();
    } catch (refusal) {
      setFailure(`${product.title} was not changed. ${errorMessage(refusal)}`);
    }
  };

  const columns: Column<Product>[] = [
    {
      key: "title",
      header: "Product",
      className: "w-full whitespace-normal",
      cell: (product) => (
        <span className="flex items-center gap-3 py-1">
          <span className="hidden size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted min-[400px]:flex">
            {product.images[0] ? (
              <MediaImage media={product.images[0].media} alt="" />
            ) : (
              <ImageOffIcon className="size-4 text-muted-foreground" aria-label="No picture" />
            )}
          </span>
          <span className="flex min-w-0 flex-col">
            <Link
              href={`/products/${product.id}`}
              className="font-medium break-words underline-offset-4 hover:underline"
            >
              {product.title}
            </Link>
            <span className="text-xs text-muted-foreground md:hidden">
              {categoryName(product)}
              {categoryName(product) && " · "}
              {priceSummary(product.variants)}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      hideBelow: "md",
      cell: (product) => <span className="text-muted-foreground">{categoryName(product)}</span>,
    },
    {
      key: "variants",
      header: "Variants",
      hideBelow: "lg",
      align: "right",
      cell: (product) => product.variants.length,
    },
    {
      key: "price",
      header: "Price",
      hideBelow: "md",
      align: "right",
      cell: (product) => <span className="whitespace-nowrap">{priceSummary(product.variants)}</span>,
    },
    {
      key: "stock",
      header: "Stock",
      hideBelow: "lg",
      cell: (product) => (
        <span className="text-muted-foreground">{product.trackStock ? "Counted" : "Not counted"}</span>
      ),
    },
    {
      key: "active",
      header: "In shop",
      cell: (product) => (
        <Switch
          className="align-middle"
          checked={product.active}
          aria-label={`Show ${product.title} in the shop`}
          disabled={switching.isLoading && switching.originalArgs?.id === product.id}
          onCheckedChange={(active) => void toggle(product, active)}
        />
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      // On phones, delete from the product's own screen.
      hideBelow: "sm",
      align: "right",
      cell: (product) => (
        <ConfirmButton
          variant="ghost"
          size="icon"
          aria-label={`Delete ${product.title}`}
          title={`Delete the product ${product.title}?`}
          description="It cannot be brought back. A product with stock history cannot be deleted; switch it off to hide it from the shop."
          onConfirm={async () => {
            await remove(product.id).unwrap();
            toast("Product deleted");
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
        title="Products"
        actions={
          <Button asChild>
            <Link href="/products/new">
              <PlusIcon aria-hidden />
              New product
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-3">
        <div role="search" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_10rem]">
          <div className="relative">
            <label htmlFor={`${id}-q`} className="sr-only">
              Search by title or SKU
            </label>
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={`${id}-q`}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Title or SKU"
              className="pl-8"
              autoComplete="off"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <label className="sr-only" htmlFor={`${id}-category`}>
              Category
            </label>
            <NativeSelect id={`${id}-category`} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">All categories</option>
              {categories.data?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
            <label className="sr-only" htmlFor={`${id}-shown`}>
              In the shop
            </label>
            <NativeSelect id={`${id}-shown`} value={shown} onChange={(event) => setShown(event.target.value as Shown)}>
              <option value="all">In shop or not</option>
              <option value="true">In the shop</option>
              <option value="false">Not in the shop</option>
            </NativeSelect>
          </div>
        </div>
        {failure && <FormAlert>{failure}</FormAlert>}
        <DataTable
          caption="Products"
          columns={columns}
          data={products.data?.items}
          getRowId={(product) => product.id}
          total={products.data?.total ?? 0}
          page={page}
          pageSize={PRODUCT_PAGE_SIZE}
          onPageChange={setPage}
          isLoading={products.isLoading}
          isFetching={products.isFetching}
          error={products.error}
          onRetry={products.refetch}
          emptyMessage={
            filtered ? "No products match this search or these filters." : "No products yet. Add one with New product."
          }
        />
      </div>
    </>
  );
}
