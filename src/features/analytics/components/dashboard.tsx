"use client";

import {
  ArrowRightIcon,
  BoxesIcon,
  CircleSlashIcon,
  IndianRupeeIcon,
  PackageMinusIcon,
  PackagePlusIcon,
  PlusIcon,
  StoreIcon,
  TriangleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Pie, PieChart } from "recharts";
import { cn } from "cn";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { inventoryHref } from "@/features/inventory/inventory-filters";
import { formatKolkata, signed } from "@/features/inventory/ledger-values";
import { REASON_LABELS, rowName } from "@/features/inventory/stock-values";
import { formatRupees } from "@/lib/money";
import type { Dashboard as Figures, InventoryRow, StockMovement } from "@/lib/types";
import { useGetAnalyticsQuery, useGetDashboardQuery } from "../api";
import { buckets, totals } from "../flow";
import { count, plural } from "../format";
import { kolkataToday, presetRange } from "../range";
import { FlowChart } from "./flow-chart";
import { LoadFailure } from "./load-failure";
import { FOOT_LINK, Nothing, Panel, ROW_LINK } from "./panel";

/** The four things the owner does most. */
function QuickActions() {
  const actions = [
    { title: "New stock arrived", href: inventoryHref({}), icon: PackagePlusIcon },
    { title: "Something was sold", href: inventoryHref({}), icon: PackageMinusIcon },
    { title: "Add a product", href: "/products/new", icon: PlusIcon },
    { title: "Change my website", href: "/home", icon: StoreIcon },
  ];
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {actions.map((action) => (
        <Button key={action.title} asChild variant="outline" className="h-12 justify-start gap-2 whitespace-normal">
          <Link href={action.href}>
            <action.icon className="size-5" aria-hidden />
            {action.title}
          </Link>
        </Button>
      ))}
    </nav>
  );
}

/** The four numbers that matter, each opening the screen behind it. */
function Tiles({ figures }: { figures: Figures }) {
  const { unitsInStock, stockValuePaise, unpricedUnits, lowCount, soldOutCount } = figures;
  const nonePriced = unitsInStock > 0 && unpricedUnits === unitsInStock;
  const tiles = [
    { label: "Pieces in stock", value: count(unitsInStock), href: inventoryHref({}), icon: BoxesIcon, tone: "" },
    {
      label: "Stock worth",
      value: nonePriced ? "No prices yet" : formatRupees(stockValuePaise),
      note: unpricedUnits > 0 ? `${plural(unpricedUnits, "piece has", "pieces have")} no price` : undefined,
      href: inventoryHref({}),
      icon: IndianRupeeIcon,
      tone: "",
    },
    {
      label: "Running low",
      value: count(lowCount),
      href: inventoryHref({ state: "low", shown: "true" }),
      icon: TriangleAlertIcon,
      tone: lowCount > 0 ? "border-warning-border bg-warning-surface text-warning" : "",
    },
    {
      label: "Sold out",
      value: count(soldOutCount),
      href: inventoryHref({ state: "sold_out", shown: "true" }),
      icon: CircleSlashIcon,
      tone: soldOutCount > 0 ? "border-destructive/25 bg-destructive-surface text-destructive" : "",
    },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <li key={tile.label} className="min-w-0">
          <Link
            href={tile.href}
            className={cn(
              "flex h-full flex-col gap-1 rounded-lg border p-4 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50",
              tile.tone,
            )}
          >
            <span className="flex items-center justify-between gap-2 text-sm">
              {tile.label}
              <tile.icon className="size-4 shrink-0" aria-hidden />
            </span>
            <span className="text-2xl font-semibold tracking-tight break-words md:text-3xl">{tile.value}</span>
            {tile.note && <span className="text-xs text-muted-foreground">{tile.note}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A ring of every item on sale by how its stock stands, with the same figures listed beside it. */
function StockHealth({ figures }: { figures: Figures }) {
  const hatch = `ring-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { lowCount, soldOutCount, trackedCount, activeVariants } = figures;
  const parts = [
    { state: "in_stock", label: "Enough in stock", value: Math.max(0, trackedCount - lowCount - soldOutCount), fill: "var(--chart-1)", key: "bg-chart-1" },
    { state: "low", label: "Running low", value: lowCount, fill: "var(--warning)", key: "bg-warning" },
    { state: "sold_out", label: "Sold out", value: soldOutCount, fill: "var(--destructive)", key: "bg-destructive" },
    { state: "untracked", label: "Not counted yet", value: Math.max(0, activeVariants - trackedCount), fill: `url(#${hatch})`, key: "hatched" },
  ] as const;
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <Panel title="How is my stock?">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 sm:flex-row">
        <div aria-hidden className="relative size-48 shrink-0">
          <ChartContainer config={{}} className="aspect-square size-48">
            <PieChart>
              <defs>
                <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="5" height="5" fill="var(--muted)" />
                  <rect width="2" height="5" fill="var(--chart-3)" />
                </pattern>
              </defs>
              <Pie data={parts.filter((part) => part.value > 0)} dataKey="value" nameKey="label" innerRadius={60} outerRadius={92} isAnimationActive={false} />
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
            </PieChart>
          </ChartContainer>
          <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-semibold">{count(total)}</span>
            <span className="text-xs text-muted-foreground">items</span>
          </span>
        </div>
        <ul className="w-full min-w-0">
          {parts.map((part) => (
            <li key={part.state}>
              <Link
                href={inventoryHref({ state: part.state, shown: "true" })}
                className="flex min-h-10 items-center gap-2 text-sm underline-offset-4 hover:underline"
              >
                <span aria-hidden className={cn("size-3.5 shrink-0 rounded-sm border", part.key)} />
                <span className="min-w-0 flex-1">{part.label}</span>
                <span className="text-lg font-semibold">{count(part.value)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

/** Ranked horizontal bars: a name, its figure, and a bar as long as the figure is large. */
function Bars({ rows }: { rows: { key: string; label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="flex flex-col gap-3 p-4 text-sm">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-col gap-1">
          <span className="flex justify-between gap-3">
            <span className="min-w-0 break-words">{row.label}</span>
            <span className="font-semibold">{count(row.value)}</span>
          </span>
          <span aria-hidden className="block h-3 overflow-hidden rounded-sm bg-muted">
            <span className="block h-full rounded-sm bg-chart-1" style={{ width: `${(row.value / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function ByCategory({ figures }: { figures: Figures }) {
  const counted = figures.unitsInStock > 0;
  return (
    <Panel title={counted ? "Pieces in stock by category" : "Items on sale by category"}>
      {figures.byCategory.length === 0 ? (
        <Nothing>Nothing is on sale yet.</Nothing>
      ) : (
        <Bars
          rows={figures.byCategory.map((row) => ({
            key: row.categoryName,
            label: row.categoryName,
            value: counted ? row.pieces : row.items,
          }))}
        />
      )}
    </Panel>
  );
}

/** The last 30 days, drawn: what came in and went out, and the items that moved most. */
function Movement() {
  const [range] = useState(() => presetRange(30, kolkataToday()));
  const { data, error, isFetching, refetch } = useGetAnalyticsQuery(range, { refetchOnMountOrArgChange: true });
  if (!data) {
    if (error && !isFetching) return <LoadFailure error={error} onRetry={refetch} />;
    return <Skeleton className="h-72 w-full" />;
  }
  const { added, removed } = totals(data.daily);
  const { rows } = buckets(data.daily);
  return (
    <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
      <Panel title="Stock in and out, last 30 days" note={`${count(added)} came in, ${count(removed)} went out`}>
        <div className="flex flex-col gap-3 p-4">
          <p aria-hidden className="flex gap-4 text-sm">
            <span className="flex items-center gap-1.5">
              <span className="w-5 border-t-2 border-chart-1" />
              Came in
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-5 border-t-2 border-dashed border-chart-3" />
              Went out
            </span>
          </p>
          <FlowChart rows={rows} />
        </div>
      </Panel>
      <Panel title="Moving fastest, last 30 days">
        {data.mostMoved.length === 0 ? (
          <Nothing>Nothing has moved yet.</Nothing>
        ) : (
          <Bars rows={data.mostMoved.slice(0, 5).map((row) => ({ key: row.variantId, label: row.label, value: row.units }))} />
        )}
      </Panel>
    </div>
  );
}

/** One line and one button while there is nothing to count: the charts below still show. */
function StartHere({ figures }: { figures: Figures }) {
  const empty = figures.activeVariants === 0;
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-input bg-muted/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <h2 className="text-sm font-semibold">{empty ? "Nothing is on sale yet" : "You are not counting any stock yet"}</h2>
      <Button asChild>
        {empty ? (
          <Link href="/products/new">Add your first product</Link>
        ) : (
          <Link href={inventoryHref({ state: "untracked" })}>Choose items to count</Link>
        )}
      </Button>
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
      title={low ? "Running low: order more" : "Sold out"}
      note={total > rows.length ? `Showing ${count(rows.length)} of ${count(total)}.` : undefined}
    >
      {rows.length === 0 ? (
        <Nothing>{low ? "Nothing is running low." : "Nothing is sold out."}</Nothing>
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
          {low ? "See all running low" : "See all sold out"}
          <ArrowRightIcon className="size-4" aria-hidden />
        </Link>
      )}
    </Panel>
  );
}

function Recent({ movements }: { movements: StockMovement[] }) {
  return (
    <Panel title="Latest stock changes" note="Newest first.">
      {movements.length === 0 ? (
        <Nothing>No stock changes yet. They appear when stock is added or removed.</Nothing>
      ) : (
        <ul className="divide-y">
          {movements.slice(0, 5).map((movement) => (
            <li key={movement.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="flex min-w-0 flex-col">
                <Link href={`/ledger?variantId=${movement.variantId}`} className={ROW_LINK}>
                  {rowName(movement)}
                </Link>
                <span className="text-muted-foreground">
                  {REASON_LABELS[movement.reason]} ·{" "}
                  <span className="whitespace-nowrap">{formatKolkata(movement.createdAt)}</span>
                </span>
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
        See full history
        <ArrowRightIcon className="size-4" aria-hidden />
      </Link>
    </Panel>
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
      <PageHeader title="Today" description="Your shop at a glance." />
      <div className="flex flex-col gap-5">
        <QuickActions />
        {error && !isFetching && <LoadFailure error={error} onRetry={refetch} />}
        {!data ? (
          !error || isFetching ? (
            <Loading />
          ) : null
        ) : (
          <>
            {!tracking && <StartHere figures={data} />}
            <Tiles figures={data} />
            <div className="grid gap-5 lg:grid-cols-2">
              <StockHealth figures={data} />
              <ByCategory figures={data} />
            </div>
            <Movement />
            {tracking && (
              <div className="grid items-start gap-5 lg:grid-cols-2">
                <StockList state="low" rows={data.low} total={data.lowCount} />
                <StockList state="sold_out" rows={data.soldOut} total={data.soldOutCount} />
              </div>
            )}
            {data.recent.length > 0 && <Recent movements={data.recent} />}
          </>
        )}
        <p className="text-xs text-muted-foreground">
          Orders come to your WhatsApp. This panel does not record orders or money.
        </p>
      </div>
    </>
  );
}
