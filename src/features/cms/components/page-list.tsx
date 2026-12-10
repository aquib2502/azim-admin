"use client";

import Link from "next/link";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { PageHeader } from "@/components/layout/page-header";
import type { Page } from "@/lib/types";
import { useGetPagesQuery } from "../api";
import { pageName } from "../page-slugs";

const state = (page: Page) => (page.active ? "On the website" : page.body.trim() ? "Hidden" : "Not written yet");

const columns: Column<Page>[] = [
  {
    key: "page",
    header: "Page",
    className: "w-full whitespace-normal",
    cell: (page) => (
      <span className="flex flex-col gap-0.5 py-1">
        <Link href={`/pages/${page.slug}`} className="font-medium underline-offset-4 hover:underline">
          {pageName(page.slug)}
        </Link>
        {page.title !== pageName(page.slug) && <span className="text-sm text-muted-foreground">{page.title}</span>}
      </span>
    ),
  },
  {
    key: "address",
    header: "Address",
    hideBelow: "sm",
    cell: (page) => <span className="font-mono text-xs text-muted-foreground">/{page.slug}</span>,
  },
  {
    key: "state",
    header: "State",
    cell: (page) => <span className={page.active ? undefined : "text-muted-foreground"}>{state(page)}</span>,
  },
];

export function PageList() {
  const { data, error, isLoading, refetch } = useGetPagesQuery(undefined, { refetchOnMountOrArgChange: true });

  return (
    <>
      <PageHeader
        title="Pages"
        description="The website has these seven. A page shows only when it is written and switched on."
      />
      <DataTable
        caption="Pages"
        columns={columns}
        data={data}
        getRowId={(page) => page.slug}
        total={data?.length ?? 0}
        page={1}
        pageSize={20}
        onPageChange={() => {}}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        emptyMessage="No pages to show."
      />
    </>
  );
}
