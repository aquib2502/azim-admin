"use client";

import { ArrowRightIcon, CircleSlashIcon, TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { cn } from "cn";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inventoryHref } from "@/features/inventory/inventory-filters";
import { formatKolkata, signed } from "@/features/inventory/ledger-values";
import { REASON_LABELS, rowName } from "@/features/inventory/stock-values";
import { formatRupees } from "@/lib/money";
import type { Dashboard as Figures, InventoryRow, StockMovement } from "@/lib/types";
import { useGetDashboardQuery } from "../api";
import { count, plural } from "../format";
import { LoadFailure } from "./load-failure";
import { FOOT_LINK, Nothing, Panel, ROW_LINK } from "./panel";

function Figure({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1 bg-background p-4 lg:justify-start">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight break-words">{children}</dd>
    </div>
  );
}

/** Units, value, low and sold out: the API counts tracked, active items only. */
function TrackedStock({ figures }: { figures: Figures }) {
  const id = useId();
  const { unitsInStock, stockValuePaise, unpricedUnits, lowCount, soldOutCount } = figures;
  const nonePriced = unitsInStock > 0 && unpricedUnits === unitsInStock;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-base font-semibold">
        Stock of tracked items
      </h2>
      {/* One ruled block: the gaps show the border colour through as hairlines. */}
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="col-span-3 flex min-w-0 flex-col gap-1 bg-background p-4 lg:col-span-1">
          <dt className="text-sm text-muted-foreground">Stock value at selling price</dt>
          <dd className={cn("font-semibold tracking-tight break-words", nonePriced ? "text-2xl" : "text-3xl")}>
            {nonePriced ? "No prices yet" : formatRupees(stockValuePaise)}
          </dd>
          <dd className="text-sm text-muted-foreground">
            {unpricedUnits === 0
              ? "Every unit counted here has a price."
              : `${plural(unpricedUnits, "unit has", "units have")} no price and ${unpricedUnits === 1 ? "is" : "are"} not in this value.`}
          </dd>
        </div>
        <Figure label="Units in stock">{count(unitsInStock)}</Figure>
        <Figure
          label={
            <span className={cn("flex items-center gap-1.5", lowCount > 0 && "text-warning")}>
              {lowCount > 0 && <TriangleAlertIcon className="size-3.5 shrink-0" aria-hidden />}
              Low stock
            </span>
          }
        >
          {count(lowCount)}
        </Figure>
        <Figure
          label={
            <span className={cn("flex items-center gap-1.5", soldOutCount > 0 && "text-destructive")}>
              {soldOutCount > 0 && <CircleSlashIcon className="size-3.5 shrink-0" aria-hidden />}
              Sold out
            </span>
          }
        >
          {count(soldOutCount)}
        </Figure>
      </dl>
    </section>
  );
}

function OnSale({ figures }: { figures: Figures }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <h2 id={id} className="font-medium">
        On sale, tracked or not
      </h2>
      <p className="text-muted-foreground">
        {plural(figures.activeProducts, "product", "products")} with{" "}
        {plural(figures.activeVariants, "variant", "variants")}
      </p>
      <Link href={inventoryHref({ state: "untracked" })} className="py-1 underline underline-offset-4">
        See items not tracked
      </Link>
    </section>
  );
}

/**
 * The ten the API sends, each opening its own row in the inventory, where stock is added. The
 * inventory also lists products taken off sale, so the link along the foot promises no number.
 */
function StockList({
  state,
  rows,
  total,
}: {
  state: "low" | "sold_out";
  rows: InventoryRow[];
  total: number;
}) {
  const low = state === "low";
  return (
    <Panel
      title={low ? "Low stock" : "Sold out"}
      note={`${low ? "At or below the warning level, fewest first." : "Nothing left on the shelf."}${
        total > rows.length ? ` Showing ${count(rows.length)} of ${count(total)}.` : ""
      }`}
    >
      {rows.length === 0 ? (
        <Nothing>{low ? "No tracked item is running low." : "No tracked item is sold out."}</Nothing>
      ) : (
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.variantId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="flex min-w-0 flex-col">
                <Link href={inventoryHref({ q: row.sku })} className={ROW_LINK}>
                  {row.productTitle}
                </Link>
                {row.variantLabel && <span className="break-words text-muted-foreground">{row.variantLabel}</span>}
              </span>
              <span className={cn("shrink-0 font-medium", low ? "text-warning" : "text-destructive")}>
                {low ? `${count(row.stockOnHand)} left` : "Sold out"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {total > 0 && (
        <Link href={inventoryHref({ state, shown: "true" })} className={FOOT_LINK}>
          {low ? "See low stock in inventory" : "See sold-out items in inventory"}
          <ArrowRightIcon className="size-4" aria-hidden />
        </Link>
      )}
    </Panel>
  );
}

function Recent({ movements }: { movements: StockMovement[] }) {
  return (
    <Panel title="Recent changes" note="The last ten, in India time.">
      {movements.length === 0 ? (
        <Nothing>No stock changes yet. They appear when stock is added or removed.</Nothing>
      ) : (
        <ul className="divide-y">
          {movements.map((movement) => (
            <li key={movement.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="flex min-w-0 flex-col">
                <Link href={`/ledger?variantId=${movement.variantId}`} className={ROW_LINK}>
                  {rowName(movement)}
                </Link>
                <span className="text-muted-foreground">
                  {REASON_LABELS[movement.reason]} ·{" "}
                  <span className="whitespace-nowrap">{formatKolkata(movement.createdAt)}</span>
                </span>
                <span className="text-xs break-all text-muted-foreground">{movement.userEmail}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="font-semibold">{signed(movement.quantity)}</span>
                <span className="text-muted-foreground">now {count(movement.balanceAfter)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link href="/ledger" className={FOOT_LINK}>
        Open the ledger
        <ArrowRightIcon className="size-4" aria-hidden />
      </Link>
    </Panel>
  );
}

/** Day one: every product is untracked, so there is something to do rather than figures to read. */
function FirstRun({ figures }: { figures: Figures }) {
  const empty = figures.activeVariants === 0;
  return (
    <section className="max-w-2xl rounded-lg border p-5 sm:p-6">
      <h2 className="text-base font-semibold">{empty ? "Nothing is on sale yet" : "Nothing on sale is being tracked yet"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {empty
          ? "Add a product, or switch one on, and then track its stock. Counts and warnings appear here."
          : `${plural(figures.activeProducts, "product is", "products are")} on sale, with ${plural(figures.activeVariants, "variant", "variants")}. Once an item is tracked, its count, value and low or sold-out warnings appear here.`}
      </p>
      {!empty && (
        <ol className="mt-4 divide-y border-y text-sm">
          {[
            "Open the inventory and find an item you have on the shelf.",
            "Press Start tracking and enter how many there are of each size and colour.",
            "From then on, use Add and Remove whenever stock comes in or goes out.",
          ].map((step, index) => (
            <li key={step} className="flex gap-3 py-3">
              <span className="w-4 shrink-0 font-semibold" aria-hidden>
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      )}
      <Button asChild className="mt-5 w-full sm:w-auto">
        {empty ? (
          <Link href="/products/new">Add a product</Link>
        ) : (
          <Link href={inventoryHref({ state: "untracked" })}>Choose items to track</Link>
        )}
      </Button>
    </section>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-5">
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

export function Dashboard() {
  // Stock is changed by others too: never open on old figures.
  const { data, error, isFetching, refetch } = useGetDashboardQuery(undefined, { refetchOnMountOrArgChange: true });
  // A tracked item has stock or is sold out, so neither means nothing is tracked.
  const tracking = data !== undefined && (data.unitsInStock > 0 || data.soldOutCount > 0);

  return (
    <>
      <PageHeader title="Dashboard" description="Stock as it stands now." />
      <div className="flex flex-col gap-5">
        {error && !isFetching && <LoadFailure error={error} onRetry={refetch} />}
        {!data ? (
          !error || isFetching ? (
            <Loading />
          ) : null
        ) : tracking ? (
          <>
            <TrackedStock figures={data} />
            <OnSale figures={data} />
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <StockList state="low" rows={data.low} total={data.lowCount} />
              <StockList state="sold_out" rows={data.soldOut} total={data.soldOutCount} />
            </div>
            <Recent movements={data.recent} />
          </>
        ) : (
          <>
            <FirstRun figures={data} />
            {data.recent.length > 0 && <Recent movements={data.recent} />}
          </>
        )}
      </div>
    </>
  );
}
