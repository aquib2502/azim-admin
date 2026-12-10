"use client";

import { RotateCwIcon } from "lucide-react";
import type { ReactNode } from "react";
import { FormAlert } from "@/components/forms/form-alert";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientPage } from "@/hooks/use-client-page";
import { errorMessage } from "@/lib/errors";
import type { Media } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useGetMediaQuery } from "../api";

const PAGE_SIZE = 24;

/** The library as a grid with its loading, empty, error and pagination states. */
export function MediaGrid({ children, className }: { children: (media: Media) => ReactNode; className: string }) {
  const { data, error, isLoading, refetch } = useGetMediaQuery();
  const { page, pageSize, setPage, total, rows } = useClientPage(data, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      {error !== undefined && (
        <div className="flex flex-wrap items-start gap-2">
          <FormAlert className="min-w-0 flex-1">{errorMessage(error)}</FormAlert>
          <Button type="button" variant="outline" onClick={() => void refetch()}>
            <RotateCwIcon aria-hidden />
            Try again
          </Button>
        </div>
      )}

      {isLoading && (
        <div className={cn("grid gap-3", className)} aria-busy>
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="aspect-square rounded-lg" />
          ))}
        </div>
      )}

      {rows && rows.length === 0 && (
        <p className="rounded-lg border px-4 py-10 text-center text-sm text-muted-foreground">
          No images yet. Add one with Upload images.
        </p>
      )}

      {rows && rows.length > 0 && (
        <>
          <ul className={cn("grid gap-3", className)}>
            {rows.map((media) => (
              <li key={media.id} className="min-w-0">
                {children(media)}
              </li>
            ))}
          </ul>
          {total > PAGE_SIZE && (
            <PaginationBar page={page} pageSize={pageSize} shown={rows.length} total={total} onPageChange={setPage} />
          )}
        </>
      )}
    </div>
  );
}
