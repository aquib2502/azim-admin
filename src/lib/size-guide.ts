import type { SizeGuide } from "./types";

/** A size guide that exists. `SizeGuide` is also null: none. */
export type SizeTable = NonNullable<SizeGuide>;

/** The API's limits. */
export const MAX_COLUMNS = 20;
export const MAX_ROWS = 100;
export const MAX_CELL = 100;

export const newSizeGuide = (): SizeTable => ({ columns: ["Size", ""], rows: [["", ""]] });

export function addColumn(guide: SizeTable): SizeTable {
  if (guide.columns.length >= MAX_COLUMNS) return guide;
  return { columns: [...guide.columns, ""], rows: guide.rows.map((row) => [...row, ""]) };
}

export function removeColumn(guide: SizeTable, column: number): SizeTable {
  if (guide.columns.length <= 1) return guide;
  const keep = (_: string, index: number) => index !== column;
  return { columns: guide.columns.filter(keep), rows: guide.rows.map((row) => row.filter(keep)) };
}

export function addRow(guide: SizeTable): SizeTable {
  if (guide.rows.length >= MAX_ROWS) return guide;
  return { columns: guide.columns, rows: [...guide.rows, guide.columns.map(() => "")] };
}

export const removeRow = (guide: SizeTable, row: number): SizeTable => ({
  columns: guide.columns,
  rows: guide.rows.filter((_, index) => index !== row),
});

export const setColumn = (guide: SizeTable, column: number, name: string): SizeTable => ({
  columns: guide.columns.map((old, index) => (index === column ? name : old)),
  rows: guide.rows,
});

export const setCell = (guide: SizeTable, row: number, column: number, value: string): SizeTable => ({
  columns: guide.columns,
  rows: guide.rows.map((cells, r) =>
    r === row ? cells.map((old, c) => (c === column ? value : old)) : cells,
  ),
});

/** What is saved: trimmed, without rows that were left entirely blank. */
export function cleanSizeGuide(guide: SizeGuide): SizeGuide {
  if (!guide) return null;
  return {
    columns: guide.columns.map((name) => name.trim()),
    rows: guide.rows.map((row) => row.map((cell) => cell.trim())).filter((row) => row.some(Boolean)),
  };
}

/** Why the guide cannot be saved yet, or null. */
export function sizeGuideError(guide: SizeGuide): string | null {
  return guide && guide.columns.some((name) => !name.trim())
    ? "Name every column of the size guide, or remove the empty one."
    : null;
}
