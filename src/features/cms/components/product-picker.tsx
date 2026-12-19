"use client";

import { ImageOffIcon, PlusIcon, RotateCwIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetCategoriesQuery } from "@/features/catalog/api";
import { moveItem } from "@/features/catalog/category-values";
import { PRODUCT_PAGE_SIZE, useGetProductQuery, useGetProductsQuery } from "@/features/catalog/product-api";
import { MediaImage } from "@/features/media/components/media-image";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { useSettled } from "@/hooks/use-settled";
import { errorCode, errorMessage } from "@/lib/errors";
import type { Category, Id, Product } from "@/lib/types";
import { ChosenList, ChosenRow, Note, OrderButtons } from "./chosen-list";

/** Why the website leaves a product out, as the API decides it; null when it is shown. */
function hiddenReason(product: Product, categories: Category[] | undefined): string | null {
  if (!product.active) return "Hidden on the website: switched off";
  if (!product.variants.some((variant) => variant.active)) return "Hidden on the website: no size or colour is on sale";
  if (categories?.find((category) => category.id === product.categoryId)?.active === false) {
    return "Hidden on the website: its category is switched off";
  }
  return null;
}

function Thumb({ product }: { product: Product }) {
  const image = product.images[0]?.media;
  return image ? (
    <MediaImage media={image} alt="" />
  ) : (
    <span className="flex size-full items-center justify-center">
      <ImageOffIcon className="size-4 text-muted-foreground" aria-label="No picture" />
    </span>
  );
}

type ChosenProductProps = {
  id: Id;
  index: number;
  count: number;
  categories: Category[] | undefined;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  extra?: ReactNode;
};

function ChosenProduct({ id, index, count, categories, onMove, onRemove, extra }: ChosenProductProps) {
  const { data, error, isFetching } = useGetProductQuery(id, { refetchOnMountOrArgChange: 30 });
  // A failed re-read keeps the old data, so the error is looked at first.
  const deleted = errorCode(error) === "NOT_FOUND";
  const product = deleted ? undefined : data;
  const name = deleted ? "Deleted product" : (data?.title ?? `product ${index + 1}`);
  const reason = product ? hiddenReason(product, categories) : null;

  return (
    <ChosenRow
      picture={product ? <Thumb product={product} /> : <Skeleton className={error ? "size-full animate-none" : "size-full"} />}
      title={deleted || data ? name : error ? "Could not read this product" : "Loading…"}
      note={
        deleted ? (
          <Note>Deleted. It is removed when you save.</Note>
        ) : reason ? (
          <Note>{reason}</Note>
        ) : error && !isFetching ? (
          <Note>{errorMessage(error)}</Note>
        ) : null
      }
      buttons={<OrderButtons name={name} index={index} count={count} onMove={onMove} onRemove={onRemove} />}
    >
      {!deleted && extra}
    </ChosenRow>
  );
}

export type ProductPickerProps = {
  /** Product ids in website order. */
  value: Id[];
  onChange: (value: Id[]) => void;
  /** The most the section takes. */
  max?: number;
  /** More settings under each chosen product (the hero's picture and backdrop). */
  renderExtra?: (id: Id, index: number) => ReactNode;
};

/** Search the products, add them, and put them in order. A product can be chosen once. */
export function ProductPicker({ value, onChange, max = 50, renderExtra }: ProductPickerProps) {
  const [open, setOpen] = useState(false);
  useResetOnHide(() => setOpen(false));
  const categories = useGetCategoriesQuery();

  return (
    <div className="flex min-w-0 flex-col items-start gap-3">
      {value.length > 0 && (
        <div className="w-full">
          <ChosenList>
            {value.map((id, index) => (
              <ChosenProduct
                key={id}
                id={id}
                index={index}
                count={value.length}
                categories={categories.data}
                onMove={(delta) => onChange(moveItem(value, index, delta))}
                onRemove={() => onChange(value.filter((other) => other !== id))}
                extra={renderExtra?.(id, index)}
              />
            ))}
          </ChosenList>
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline">
            <PlusIcon aria-hidden />
            Add products
          </Button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-xl">
          <SearchProducts value={value} max={max} categories={categories.data} onAdd={(id) => onChange([...value, id])} />
          <DialogFooter className="sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {value.length >= max ? `${max} chosen, the most this section takes` : `${value.length} chosen`}
            </p>
            <Button type="button" onClick={() => setOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type SearchProps = {
  value: Id[];
  max: number;
  categories: Category[] | undefined;
  onAdd: (id: Id) => void;
};

function SearchProducts({ value, max, categories, onAdd }: SearchProps) {
  const id = useId();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useSettled(search.trim());
  const { data, error, isFetching, refetch } = useGetProductsQuery({ page, q }, { refetchOnMountOrArgChange: 30 });
  const full = value.length >= max;

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>Add products</DialogTitle>
        <DialogDescription>They appear on the website in the order you add them.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-search`} className="text-sm font-medium">
          Search by name or item code
        </label>
        <Input
          id={`${id}-search`}
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? (
          <div className="flex flex-col items-start gap-3">
            <FormAlert>{errorMessage(error)}</FormAlert>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              <RotateCwIcon aria-hidden />
              Try again
            </Button>
          </div>
        ) : !data ? (
          <div className="flex flex-col gap-2" aria-busy>
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {q ? "No product matches that." : "No products yet. Add one under Products."}
          </p>
        ) : (
          <ul className={isFetching ? "divide-y opacity-60" : "divide-y"}>
            {data.items.map((product) => {
              const chosen = value.includes(product.id);
              const reason = hiddenReason(product, categories);
              return (
                <li key={product.id} className="flex items-center gap-3 py-2">
                  <div className="size-12 shrink-0 overflow-hidden rounded-md border bg-muted">
                    <Thumb product={product} />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium break-words">{product.title}</span>
                    {reason && <Note>{reason}</Note>}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={chosen || full}
                    aria-label={chosen ? `${product.title} is already chosen` : `Add ${product.title}`}
                    onClick={() => onAdd(product.id)}
                  >
                    {chosen ? "Added" : "Add"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {data && data.total > PRODUCT_PAGE_SIZE && (
        <PaginationBar
          page={page}
          pageSize={PRODUCT_PAGE_SIZE}
          shown={data.items.length}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </>
  );
}
