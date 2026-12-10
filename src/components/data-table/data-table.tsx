"use client";

import { ChevronLeftIcon, ChevronRightIcon, RotateCwIcon } from "lucide-react";
import { useEffect, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

export type Column<T> = {
  /** Unique within the table. */
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Numbers and quantities align right. */
  align?: "left" | "right";
  /** Hide on narrow screens; keep the columns that identify the row. */
  hideBelow?: "sm" | "md" | "lg";
  className?: string;
};

export type DataTableProps<T> = {
  columns: Column<T>[];
  /** undefined until the first page arrives. */
  data: T[] | undefined;
  getRowId: (row: T) => string;
  /** Rows across every page, from `Paged.total`. */
  total: number;
  /** 1-based. */
  page: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  /** First load, nothing to show yet. */
  isLoading: boolean;
  /** A later load (page change, refetch): the rows stay, dimmed. */
  isFetching?: boolean;
  error: unknown;
  onRetry: () => void;
  /** Say what is missing and, when it helps, what to do: "No products yet. Add one with New product." */
  emptyMessage: ReactNode;
  /** Optional row click, for rows that open a detail screen. Keep a real link or button in the row too. */
  onRowClick?: (row: T) => void;
  caption?: string;
};

const hideClass = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell" } as const;

function cellClass<T>(column: Column<T>) {
  return cn(column.align === "right" && "text-right", column.hideBelow && hideClass[column.hideBelow], column.className);
}

const SKELETON_ROWS = 5;

/** Controls that do their own thing inside a clickable row. */
const ROW_CONTROLS = "button, a, input, select, textarea, label, [role=switch], [role=checkbox], [role=menuitem]";

/**
 * A click that should open the row: on the row itself, not on a control inside it, and not
 * from a portal (a ConfirmButton dialog), whose events bubble through React to the row.
 */
function isRowClick(event: MouseEvent<HTMLElement>) {
  const target = event.target;
  if (!(target instanceof Element) || !event.currentTarget.contains(target)) return false;
  const control = target.closest(ROW_CONTROLS);
  return control === null || !event.currentTarget.contains(control);
}

/**
 * Every list in the panel: loading rows, empty message, error with retry, and pagination.
 * Pass the RTK Query result straight in: `data={result.data?.items} total={result.data?.total ?? 0}
 * isLoading={result.isLoading} isFetching={result.isFetching} error={result.error} onRetry={result.refetch}`.
 */
export function DataTable<T>({
  columns,
  data,
  getRowId,
  total,
  page,
  pageSize = 20,
  onPageChange,
  isLoading,
  isFetching = false,
  error,
  onRetry,
  emptyMessage,
  onRowClick,
  caption,
}: DataTableProps<T>) {
  const hasRows = data !== undefined && data.length > 0;
  const showError = Boolean(error) && !isLoading;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = hasRows ? (page - 1) * pageSize + 1 : 0;
  const last = hasRows ? Math.min(total, page * pageSize) : 0;
  // A later page left empty (its last row deleted, or a stale ?page=): keep the way back visible
  // and move to the last page that still has rows.
  const pastTheEnd = !hasRows && data !== undefined && page > 1;
  const settled = !isLoading && !isFetching && !error;

  useEffect(() => {
    if (pastTheEnd && settled && page > pages) onPageChange(pages);
  }, [pastTheEnd, settled, page, pages, onPageChange]);

  const errorBlock = showError ? (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-destructive/20 bg-destructive-surface px-4 py-3 text-sm text-destructive"
    >
      <span>{errorMessage(error)}</span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCwIcon aria-hidden />
        Try again
      </Button>
    </div>
  ) : null;

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {hasRows && errorBlock}
      <Table aria-busy={isLoading || isFetching} className={cn(isFetching && !isLoading && "opacity-60 transition-opacity")}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <TableHeader className="bg-muted/60">
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead
                key={column.key}
                className={cn("h-9 px-3 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4", cellClass(column))}
              >
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <TableRow key={index} data-testid="data-table-skeleton-row" className="hover:bg-transparent">
                {columns.map((column) => (
                  <TableCell key={column.key} className={cn("h-11 px-3 first:pl-4 last:pr-4", cellClass(column))}>
                    <Skeleton className={cn("h-3.5", column.align === "right" ? "ml-auto w-10" : "w-3/4 max-w-40")} />
                  </TableCell>
                ))}
              </TableRow>
            ))}

          {!isLoading && !hasRows && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0 whitespace-normal">
                {showError ? (
                  errorBlock
                ) : (
                  <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {pastTheEnd ? "Nothing on this page." : emptyMessage}
                  </div>
                )}
              </TableCell>
            </TableRow>
          )}

          {!isLoading &&
            hasRows &&
            data.map((row) => (
              <TableRow
                key={getRowId(row)}
                onClick={onRowClick ? (event) => isRowClick(event) && onRowClick(row) : undefined}
                className={cn(onRowClick && "cursor-pointer")}
              >
                {columns.map((column) => (
                  <TableCell key={column.key} className={cn("h-11 px-3 first:pl-4 last:pr-4", cellClass(column))}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
        </TableBody>
      </Table>

      {!isLoading && data !== undefined && (total > 0 || page > 1) && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-between gap-3 border-t px-4 py-2 text-sm text-muted-foreground"
        >
          <span>{hasRows ? `${first}–${last} of ${total}` : `0 of ${total}`}</span>
          <div className="flex items-center gap-1">
            <span className="mr-2 hidden sm:inline">
              Page {page} of {pages}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeftIcon aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next page"
              disabled={page >= pages}
              onClick={() => onPageChange(page + 1)}
            >
              <ChevronRightIcon aria-hidden />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
