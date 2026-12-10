import { useState } from "react";

/**
 * Pages a list the API returns whole (media, categories, colours). A page left empty by a delete
 * falls back to the last one with rows.
 */
export function useClientPage<T>(items: T[] | undefined, pageSize: number) {
  const [wanted, setPage] = useState(1);
  const total = items?.length ?? 0;
  const page = Math.min(wanted, Math.max(1, Math.ceil(total / pageSize)));
  const start = (page - 1) * pageSize;
  return { page, pageSize, setPage, total, start, rows: items?.slice(start, start + pageSize) };
}
