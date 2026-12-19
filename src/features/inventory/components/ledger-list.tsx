"use client";

import { DownloadIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { Id, MovementReason, StockMovement } from "@/lib/types";
import { LEDGER_PAGE_SIZE, useGetLedgerQuery } from "../api";
import { dateErrors, formatKolkata, ledgerCsvHref, signed, type LedgerFilters } from "../ledger-values";
import { REASON_LABELS, rowName } from "../stock-values";

const REASON_ORDER = Object.keys(REASON_LABELS) as MovementReason[];

/** `variantId` or `productId` narrows the ledger to one item (links from the inventory and from rows). */
export function LedgerList({ variantId = "", productId = "" }: { variantId?: Id; productId?: Id }) {
  const id = useId();
  const [reason, setReason] = useState<MovementReason | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const errors = dateErrors(from, to);
  const invalid = Boolean(errors.from || errors.to);
  const filters: LedgerFilters = { variantId, productId, reason, from, to };
  const filterKey = JSON.stringify(filters);
  const [paging, setPaging] = useState({ filters: filterKey, page: 1 });
  const page = paging.filters === filterKey ? paging.page : 1;

  const ledger = useGetLedgerQuery({ page, filters }, { skip: invalid, refetchOnMountOrArgChange: true });
  const items = invalid ? [] : ledger.data?.items;
  const first = items?.[0];
  const scoped = variantId !== "" || productId !== "";

  const columns: Column<StockMovement>[] = [
    {
      key: "when",
      header: "When",
      hideBelow: "md",
      cell: (movement) => <span className="text-muted-foreground">{formatKolkata(movement.createdAt)}</span>,
    },
    {
      key: "item",
      header: "Item",
      className: "w-full whitespace-normal",
      cell: (movement) => (
        <span className="flex min-w-0 flex-col gap-0.5 py-1.5">
          <Link
            href={`/ledger?variantId=${movement.variantId}`}
            className="font-medium break-words underline-offset-4 hover:underline"
          >
            {movement.productTitle}
          </Link>
          {movement.variantLabel && <span className="break-words">{movement.variantLabel}</span>}
          <span className="font-mono text-xs text-muted-foreground">{movement.sku}</span>
          <span className="text-xs text-muted-foreground md:hidden">
            {REASON_LABELS[movement.reason]} · <span className="whitespace-nowrap">{formatKolkata(movement.createdAt)}</span>
          </span>
          {/* Below the item until there is room for columns of their own. */}
          {movement.note && <span className="text-xs break-words text-muted-foreground xl:hidden">{movement.note}</span>}
          <span className="text-xs break-all text-muted-foreground xl:hidden">{movement.userEmail}</span>
        </span>
      ),
    },
    { key: "reason", header: "Why", hideBelow: "md", cell: (movement) => REASON_LABELS[movement.reason] },
    {
      key: "change",
      header: "Change",
      align: "right",
      cell: (movement) => <span className="font-semibold">{signed(movement.quantity)}</span>,
    },
    {
      key: "balance",
      header: "Left after",
      align: "right",
      cell: (movement) => movement.balanceAfter.toLocaleString("en-IN"),
    },
    {
      key: "note",
      header: "Note",
      className: "hidden max-w-56 whitespace-normal break-words xl:table-cell",
      cell: (movement) => <span className="text-muted-foreground">{movement.note}</span>,
    },
    {
      key: "user",
      header: "By",
      className: "hidden xl:table-cell",
      cell: (movement) => <span className="text-muted-foreground">{movement.userEmail}</span>,
    },
  ];

  const date = (which: "from" | "to", label: string, value: string, set: (day: string) => void) => (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={`${id}-${which}`} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={`${id}-${which}`}
        type="date"
        value={value}
        onChange={(event) => set(event.target.value)}
        aria-invalid={Boolean(errors[which])}
        aria-describedby={errors[which] ? `${id}-${which}-error` : undefined}
      />
      {errors[which] && (
        <span id={`${id}-${which}-error`} role="alert" className="text-sm text-destructive">
          {errors[which]}
        </span>
      )}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Stock history"
        description="Every time stock was added or taken out, newest first."
        actions={
          invalid ? (
            <Button variant="outline" disabled>
              <DownloadIcon aria-hidden />
              Download for Excel
            </Button>
          ) : (
            <Button variant="outline" asChild>
              {/* A plain link: the API sends the file, with these filters and every page. */}
              <a href={ledgerCsvHref(filters)} download>
                <DownloadIcon aria-hidden />
                Download for Excel
              </a>
            </Button>
          )
        }
      />
      <div className="flex flex-col gap-3">
        {scoped && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2">
            <p className="min-w-0 text-sm break-words">
              Showing only{" "}
              <strong className="font-medium">
                {variantId
                  ? first
                    ? rowName(first)
                    : "one item"
                  : first
                    ? `${first.productTitle}, all sizes and colours`
                    : "one product"}
              </strong>
            </p>
            <Button variant="outline" asChild>
              <Link href="/ledger">Show all changes</Link>
            </Button>
          </div>
        )}
        <div role="search" className="grid grid-cols-2 items-start gap-2 sm:grid-cols-[12rem_11rem_11rem_auto]">
          <div className="col-span-2 flex min-w-0 flex-col gap-1 sm:col-span-1">
            <label htmlFor={`${id}-reason`} className="text-sm font-medium">
              Why
            </label>
            <NativeSelect
              id={`${id}-reason`}
              value={reason}
              onChange={(event) => setReason(event.target.value as MovementReason | "")}
            >
              <option value="">All reasons</option>
              {REASON_ORDER.map((value) => (
                <option key={value} value={value}>
                  {REASON_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          </div>
          {date("from", "From", from, setFrom)}
          {date("to", "To", to, setTo)}
          {(reason || from || to) && (
            <Button
              variant="ghost"
              className="col-span-2 justify-self-start sm:col-span-1 sm:mt-6"
              onClick={() => {
                setReason("");
                setFrom("");
                setTo("");
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
        <DataTable
          caption="Stock changes"
          columns={columns}
          data={items}
          getRowId={(movement) => movement.id}
          total={invalid ? 0 : (ledger.data?.total ?? 0)}
          page={invalid ? 1 : page}
          pageSize={LEDGER_PAGE_SIZE}
          onPageChange={(next) => setPaging({ filters: filterKey, page: next })}
          isLoading={ledger.isLoading}
          isFetching={ledger.isFetching}
          error={invalid ? undefined : ledger.error}
          onRetry={ledger.refetch}
          emptyMessage={
            invalid
              ? "Correct the dates to see the history."
              : reason || from || to || scoped
                ? "No stock changes match these filters."
                : "No stock changes yet. They appear when stock is added or removed."
          }
        />
      </div>
    </>
  );
}
