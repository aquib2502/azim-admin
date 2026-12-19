"use client";

import {
  CircleSlashIcon,
  EllipsisIcon,
  EyeOffIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  TriangleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { FormAlert } from "@/components/forms/form-alert";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useGetCategoriesQuery } from "@/features/catalog/api";
import { StartTrackingDialog } from "@/features/catalog/components/stock-tracking";
import { useIsMobile } from "@/hooks/use-mobile";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { useSettled } from "@/hooks/use-settled";
import { errorMessage } from "@/lib/errors";
import type { InventoryRow, StockState } from "@/lib/types";
import { INVENTORY_PAGE_SIZE, useGetInventoryQuery, useUpdateVariantMutation } from "../api";
import { inventoryHref, readInventoryFilters, type InventoryFilters } from "../inventory-filters";
import { rowName, type StockMode } from "../stock-values";
import { StockDialog } from "./stock-dialog";
import { ThresholdDialog } from "./threshold-dialog";

/** The open dialog. `key` tells one opening from the next. */
type Task = { key: number; row: InventoryRow } & ({ kind: "stock"; mode: StockMode } | { kind: "threshold" });

/** Words first; colour and an icon only when something needs attention. */
function Level({ row }: { row: InventoryRow }) {
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className={row.state === "untracked" ? "text-muted-foreground" : "text-base font-semibold"}>
        {row.state === "untracked" ? "–" : row.stockOnHand.toLocaleString("en-IN")}
      </span>
      {row.state === "low" ? (
        <span className="flex items-center gap-1 text-xs font-medium text-warning">
          <TriangleAlertIcon className="size-3" aria-hidden />
          Low stock
        </span>
      ) : row.state === "sold_out" ? (
        <span className="flex items-center gap-1 text-xs font-medium text-destructive">
          <CircleSlashIcon className="size-3" aria-hidden />
          Sold out
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">{row.state === "untracked" ? "Not counted" : "In stock"}</span>
      )}
    </span>
  );
}

/** Filtering replaces the address, so Back leaves the screen rather than undoing a filter. */
const writeFilters = (filters: InventoryFilters) => window.history.replaceState(null, "", inventoryHref(filters));

/** The search and filters live in the address, so a link can open the list already filtered. */
export function InventoryList() {
  const id = useId();
  const isMobile = useIsMobile();
  const address = readInventoryFilters(useSearchParams());
  const { q, categoryId, state, shown } = address;
  const filter = (changes: Partial<InventoryFilters>) => writeFilters({ ...address, ...changes });

  // What is in the box, and the search in the address it was last brought into line with.
  const [box, setBox] = useState({ q, text: q });
  if (box.q !== q) setBox({ q, text: box.text.trim() === q ? box.text : q });
  const typed = box.text.trim();
  const settled = useSettled(typed);
  useEffect(() => {
    // Only what has been typed and has stopped changing goes to the address.
    if (settled === typed && typed !== q && box.q === q) writeFilters({ q: typed, categoryId, state, shown });
  }, [settled, typed, box.q, q, categoryId, state, shown]);

  // A new search or filter starts from its first page.
  const filters = JSON.stringify([q, categoryId, state, shown]);
  const [paging, setPaging] = useState({ filters, page: 1 });
  const page = paging.filters === filters ? paging.page : 1;
  const filtered = q !== "" || categoryId !== "" || state !== "" || shown !== "all";

  const categories = useGetCategoriesQuery();
  const inventory = useGetInventoryQuery(
    {
      page,
      q: q || undefined,
      categoryId: categoryId || undefined,
      state: state || undefined,
      active: shown === "all" ? undefined : shown === "true",
    },
    // Sales are entered by others too: never open on old figures.
    { refetchOnMountOrArgChange: true },
  );
  const [update] = useUpdateVariantMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const [switching, setSwitching] = useState<ReadonlySet<string>>(new Set());
  /** Variants with a stock change on its way: no second one until it has answered. */
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [task, setTask] = useState<Task | null>(null);
  const openings = useRef(0);
  useResetOnHide(() => {
    setTask(null);
    setFailure(null);
  });

  const open = (row: InventoryRow, what: { kind: "stock"; mode: StockMode } | { kind: "threshold" }) => {
    openings.current += 1;
    setTask({ key: openings.current, row, ...what });
  };
  const close = (key: number) => setTask((now) => (now?.key === key ? null : now));

  const mark = (set: typeof setSaving, variantId: string, on: boolean) =>
    set((now) => {
      const next = new Set(now);
      if (on) next.add(variantId);
      else next.delete(variantId);
      return next;
    });

  const toggle = async (row: InventoryRow, active: boolean) => {
    setFailure(null);
    mark(setSwitching, row.variantId, true);
    try {
      await update({ variantId: row.variantId, productId: row.productId, changes: { active } }).unwrap();
    } catch (refusal) {
      setFailure(`${rowName(row)} was not changed. ${errorMessage(refusal)}`);
    } finally {
      mark(setSwitching, row.variantId, false);
    }
  };

  const shopSwitch = (row: InventoryRow) => (
    <Switch
      className="align-middle"
      checked={row.variantActive}
      aria-label={`Sell ${rowName(row)} on the website`}
      disabled={switching.has(row.variantId)}
      onCheckedChange={(active) => void toggle(row, active)}
    />
  );

  const actions = (row: InventoryRow) => {
    const name = rowName(row);
    const held = saving.has(row.variantId);
    return (
      <span className="flex items-center gap-2 md:justify-end">
        {row.trackStock ? (
          <>
            <Button
              variant="outline"
              aria-label={`Add stock to ${name}`}
              disabled={held}
              onClick={() => open(row, { kind: "stock", mode: "add" })}
            >
              <PlusIcon aria-hidden />
              Add
            </Button>
            <Button
              variant="outline"
              aria-label={`Remove stock from ${name}`}
              disabled={held || row.stockOnHand === 0}
              onClick={() => open(row, { kind: "stock", mode: "remove" })}
            >
              <MinusIcon aria-hidden />
              Remove
            </Button>
          </>
        ) : (
          <StartTrackingDialog
            product={{ id: row.productId }}
            triggerLabel="Start counting"
            triggerName={`Start counting stock for ${name}`}
          />
        )}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`More for ${name}`}>
              <EllipsisIcon aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 *:min-h-10 md:*:min-h-8">
            {row.trackStock && (
              <>
                <DropdownMenuItem disabled={held} onSelect={() => open(row, { kind: "stock", mode: "set" })}>
                  Correct the count
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => open(row, { kind: "threshold" })}>Low stock warning</DropdownMenuItem>
                <DropdownMenuSeparator className="min-h-0!" />
              </>
            )}
            <DropdownMenuItem asChild>
              <Link href={`/ledger?variantId=${row.variantId}`}>History of this item</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/ledger?productId=${row.productId}`}>History of the whole product</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    );
  };

  const item = (row: InventoryRow) => (
    <span className="flex min-w-0 flex-col gap-0.5 py-1.5">
      <Link href={`/products/${row.productId}`} className="font-medium break-words underline-offset-4 hover:underline">
        {row.productTitle}
      </Link>
      {row.variantLabel && <span className="break-words">{row.variantLabel}</span>}
      <span className="font-mono text-xs text-muted-foreground">{row.sku}</span>
      {!row.productActive && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <EyeOffIcon className="size-3" aria-hidden />
          Product hidden from website
        </span>
      )}
    </span>
  );

  // A phone has no room for columns: one block per variant, its figure at the top right.
  const phoneColumns: Column<InventoryRow>[] = [
    {
      key: "item",
      header: <span className="flex justify-between">Item<span>Stock</span></span>,
      className: "w-full whitespace-normal",
      cell: (row) => (
        <span className="flex flex-col gap-2 pb-1.5">
          <span className="flex items-start justify-between gap-3">
            {item(row)}
            <span className="shrink-0 pt-1.5">
              <Level row={row} />
            </span>
          </span>
          {actions(row)}
          <span className="flex min-h-8 items-center gap-2 text-xs text-muted-foreground">
            {shopSwitch(row)}
            {row.variantActive ? "On website" : "Hidden"}
          </span>
        </span>
      ),
    },
  ];

  const deskColumns: Column<InventoryRow>[] = [
    { key: "item", header: "Item", className: "w-full whitespace-normal", cell: item },
    {
      key: "category",
      header: "Category",
      hideBelow: "lg",
      cell: (row) => <span className="text-muted-foreground">{row.categoryName}</span>,
    },
    { key: "stock", header: "Stock", align: "right", cell: (row) => <Level row={row} /> },
    { key: "shop", header: "On website", cell: shopSwitch },
    { key: "actions", header: <span className="sr-only">Stock actions</span>, align: "right", cell: actions },
  ];

  return (
    <>
      <PageHeader title="Stock" description="How many you have of each item. Press Add when new stock arrives and Remove when something is sold." />
      <div className="flex flex-col gap-3">
        <div role="search" className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_12rem_10rem_10rem]">
          <div className="relative">
            <label htmlFor={`${id}-q`} className="sr-only">
              Search by name or item code
            </label>
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={`${id}-q`}
              type="search"
              value={box.text}
              onChange={(event) => setBox({ q, text: event.target.value })}
              placeholder="Search by name"
              className="pl-8"
              autoComplete="off"
              maxLength={200}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:contents">
            <label className="sr-only" htmlFor={`${id}-category`}>
              Category
            </label>
            <NativeSelect
              id={`${id}-category`}
              className="col-span-2 sm:col-span-1"
              value={categoryId}
              onChange={(event) => filter({ categoryId: event.target.value })}
            >
              <option value="">All categories</option>
              {categories.data?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
            <label className="sr-only" htmlFor={`${id}-state`}>
              Stock level
            </label>
            <NativeSelect
              id={`${id}-state`}
              value={state}
              onChange={(event) => filter({ state: event.target.value as StockState | "" })}
            >
              <option value="">Any stock level</option>
              <option value="in_stock">In stock</option>
              <option value="low">Low stock</option>
              <option value="sold_out">Sold out</option>
              <option value="untracked">Not counted</option>
            </NativeSelect>
            <label className="sr-only" htmlFor={`${id}-shown`}>
              On the website
            </label>
            <NativeSelect
              id={`${id}-shown`}
              value={shown}
              onChange={(event) => filter({ shown: event.target.value as InventoryFilters["shown"] })}
            >
              <option value="all">Shown or hidden</option>
              <option value="true">On the website</option>
              <option value="false">Hidden</option>
            </NativeSelect>
          </div>
        </div>
        {failure && <FormAlert>{failure}</FormAlert>}
        <DataTable
          caption="Stock by item"
          columns={isMobile ? phoneColumns : deskColumns}
          data={inventory.data?.items}
          getRowId={(row) => row.variantId}
          total={inventory.data?.total ?? 0}
          page={page}
          pageSize={INVENTORY_PAGE_SIZE}
          onPageChange={(next) => setPaging({ filters, page: next })}
          isLoading={inventory.isLoading}
          isFetching={inventory.isFetching}
          error={inventory.error}
          onRetry={inventory.refetch}
          emptyMessage={
            filtered
              ? "Nothing matches this search or these filters."
              : "No products yet. Add one with Add product on the Products screen."
          }
        />
      </div>
      {task?.kind === "stock" && (
        <StockDialog
          key={task.key}
          variant={task.row}
          mode={task.mode}
          onClose={() => close(task.key)}
          onSaving={(variantId, on) => mark(setSaving, variantId, on)}
        />
      )}
      {task?.kind === "threshold" && (
        <ThresholdDialog key={task.key} variant={task.row} onClose={() => close(task.key)} />
      )}
    </>
  );
}
