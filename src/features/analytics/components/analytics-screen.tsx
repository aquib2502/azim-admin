"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { cn } from "cn";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inventoryHref } from "@/features/inventory/inventory-filters";
import { REASON_LABELS } from "@/features/inventory/stock-values";
import type { Analytics } from "@/lib/types";
import { useGetAnalyticsQuery } from "../api";
import { buckets, totals } from "../flow";
import { count, plural } from "../format";
import { dayLabel, kolkataToday, PRESETS, presetRange, type Preset } from "../range";
import { FlowChart, when } from "./flow-chart";
import { LoadFailure } from "./load-failure";
import { Nothing, Panel, ROW_LINK } from "./panel";

/** Solid for added, hatched for removed, wherever the two are shown. */
const SOLID = "bg-chart-1";
const HATCHED = "hatched";

const Key = ({ className, children }: { className: string; children: string }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden className={cn("size-3 shrink-0", className)} />
    {children}
  </span>
);

/** A thin bar from a common start; its figure is written beside it. */
const Track = ({ value, max, className }: { value: number; max: number; className: string }) => (
  <span aria-hidden className="block h-2.5 min-w-0 flex-1">
    <span
      className={cn("block h-full rounded-r-sm", className)}
      style={{ width: value === 0 ? 0 : `max(4px, ${(value / max) * 100}%)` }}
    />
  </span>
);

/** "11 Nov to 10 Dec": the days the figures on screen are for, even while others load. */
const period = ({ daily }: Analytics) => `${dayLabel(daily[0].date)} to ${dayLabel(daily[daily.length - 1].date)}`;

/** The answer before the detail: three big numbers. */
function Totals({ data }: { data: Analytics }) {
  const { added, removed } = totals(data.daily);
  return (
    <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
      {[
        ["Pieces that came in", `+${count(added)}`],
        ["Pieces that went out", `−${count(removed)}`],
        ["Your stock is", added === removed ? "Unchanged" : `${added > removed ? "Up" : "Down"} by ${count(Math.abs(added - removed))}`],
      ].map(([label, figure]) => (
        <div key={label} className="bg-background p-4">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="text-3xl font-semibold tracking-tight">{figure}</dd>
        </div>
      ))}
    </dl>
  );
}

function Flow({ data }: { data: Analytics }) {
  const { unit, rows } = buckets(data.daily);
  const sum = totals(data.daily);
  return (
    <Panel
      title={`Stock in and out, ${unit} by ${unit}`}
      note={`${plural(sum.added, "piece", "pieces")} came in and ${count(sum.removed)} went out, ${period(data)}.`}
    >
      <div className="flex flex-col gap-3 p-4">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Key className="!h-0 !w-5 border-t-2 border-chart-1">Came in</Key>
          <Key className="!h-0 !w-5 border-t-2 border-dashed border-chart-3">Went out</Key>
        </p>
        <FlowChart rows={rows} />
      </div>
      <details className="border-t text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium md:min-h-10">
          Show these numbers as a table
        </summary>
        <div className="max-h-80 overflow-y-auto border-t">
          <table className="w-full">
            <caption className="sr-only">Pieces that came in and went out, by {unit}</caption>
            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 text-left font-medium">
                  {unit === "day" ? "Day" : "Week"}
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Came in
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Went out
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.from}>
                  <th scope="row" className="px-4 py-2 text-left font-normal">
                    {when(row)}
                  </th>
                  <td className="px-4 py-2 text-right">{count(row.added)}</td>
                  <td className="px-4 py-2 text-right">{count(row.removed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Panel>
  );
}

function ByReason({ rows }: { rows: Analytics["byReason"] }) {
  const sorted = [...rows].sort((a, b) => b.units - a.units);
  const max = Math.max(1, ...sorted.map((row) => row.units));
  return (
    <Panel title="Why did stock change?" note="Number of pieces for each reason.">
      <ul className="flex flex-col gap-3 p-4 text-sm">
        {sorted.map((row) => (
          <li key={row.reason} className="flex flex-col gap-1">
            <span className="flex justify-between gap-3">
              <span>{REASON_LABELS[row.reason]}</span>
              <span className="font-medium">{count(row.units)}</span>
            </span>
            <span className="flex">
              <Track value={row.units} max={max} className="bg-chart-2" />
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ByCategory({ rows }: { rows: Analytics["byCategory"] }) {
  const max = Math.max(1, ...rows.flatMap((row) => [row.added, row.removed]));
  const line = (label: string, value: number, className: string) => (
    <span className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-muted-foreground">{label}</span>
      <span className="order-last w-14 shrink-0 text-right">{count(value)}</span>
      <Track value={value} max={max} className={className} />
    </span>
  );
  return (
    <Panel title="Which categories moved?" note="Pieces that came in and went out.">
      <ul className="divide-y text-sm">
        {rows.map((row) => (
          <li key={row.categoryName} className="flex flex-col gap-1 px-4 py-3">
            <span className="font-medium break-words">{row.categoryName}</span>
            {line("Came in", row.added, SOLID)}
            {line("Went out", row.removed, HATCHED)}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Items({
  title,
  note,
  empty,
  rows,
}: {
  title: string;
  note: string;
  empty: string;
  rows: { variantId: string; label: string; figure: string }[];
}) {
  return (
    <Panel title={title} note={note}>
      {rows.length === 0 ? (
        <Nothing>{empty}</Nothing>
      ) : (
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.variantId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <Link href={`/ledger?variantId=${row.variantId}`} className={cn("min-w-0", ROW_LINK)}>
                {row.label}
              </Link>
              <span className="shrink-0">{row.figure}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Report({ data }: { data: Analytics }) {
  const moved = data.byReason.length > 0;
  const still = (
    <Items
      title="Sitting on the shelf"
      note="In stock, but nothing came in or went out."
      empty="Every item you count changed in these days."
      rows={data.notMoved.map((row) => ({
        variantId: row.variantId,
        label: row.label,
        figure: `${count(row.stockOnHand)} in stock`,
      }))}
    />
  );
  if (!moved) {
    return (
      <>
        <div className="rounded-lg border px-4 py-10 text-center text-sm text-muted-foreground">
          <p>Nothing came in or went out from {period(data)}. It shows here when you add or remove stock.</p>
          <Button variant="outline" asChild className="mt-4">
            <Link href={inventoryHref({})}>Open the Stock screen</Link>
          </Button>
        </div>
        {data.notMoved.length > 0 && still}
      </>
    );
  }
  return (
    <>
      <Totals data={data} />
      <Flow data={data} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <ByReason rows={data.byReason} />
        <ByCategory rows={data.byCategory} />
        <Items
          title="Busiest items"
          note="Most pieces in and out."
          empty="Nothing moved in this period."
          rows={data.mostMoved.map((row) => ({
            variantId: row.variantId,
            label: row.label,
            figure: plural(row.units, "piece", "pieces"),
          }))}
        />
        {still}
      </div>
      <p className="text-sm text-muted-foreground">
        First counts and mistake fixes are included in these numbers. This is stock only, not orders or money.
      </p>
    </>
  );
}

const never = () => () => {};

export function AnalyticsScreen() {
  const [days, setDays] = useState<Preset>(30);
  // Today is only known in the browser: a page built ahead of time has no today.
  const today = useSyncExternalStore(
    never,
    () => kolkataToday(),
    () => null,
  );
  const { data, error, isFetching, refetch } = useGetAnalyticsQuery(presetRange(days, today ?? "2000-01-01"), {
    skip: today === null,
    refetchOnMountOrArgChange: true,
  });

  return (
    <>
      <PageHeader
        title="Reports"
        description="What came into your shop and what went out, over the days you choose."
        actions={
          <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <Button
                key={preset}
                variant={preset === days ? "default" : "outline"}
                aria-pressed={preset === days}
                onClick={() => setDays(preset)}
              >
                Last {preset} days
              </Button>
            ))}
          </div>
        }
      />
      <div className="flex flex-col gap-5">
        {error && !isFetching && <LoadFailure error={error} onRetry={refetch} />}
        {data ? (
          <div
            aria-busy={isFetching}
            className={cn("flex flex-col gap-5", isFetching && "opacity-60 transition-opacity")}
          >
            <Report data={data} />
          </div>
        ) : !error || isFetching ? (
          <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-5">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : null}
      </div>
    </>
  );
}
