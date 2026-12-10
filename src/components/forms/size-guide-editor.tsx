"use client";

import { PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import type { KeyboardEvent } from "react";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addColumn,
  addRow,
  MAX_CELL,
  MAX_COLUMNS,
  MAX_ROWS,
  newSizeGuide,
  removeColumn,
  removeRow,
  setCell,
  setColumn,
} from "@/lib/size-guide";
import type { SizeGuide } from "@/lib/types";

export type SizeGuideEditorProps = {
  /** null: no size guide. */
  value: SizeGuide;
  onChange: (value: SizeGuide) => void;
};

/** Enter in a cell must not save the form around the table. */
const keepFormOpen = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") event.preventDefault();
};

/**
 * A size table edited as a table. Every row stays as long as the headings, within the API's limits.
 * Check `sizeGuideError` and save `cleanSizeGuide(value)` (both in `@/lib/size-guide`).
 */
export function SizeGuideEditor({ value, onChange }: SizeGuideEditorProps) {
  if (!value) {
    return (
      <Button type="button" variant="outline" className="self-start" onClick={() => onChange(newSizeGuide())}>
        <PlusIcon aria-hidden />
        Add size guide
      </Button>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60">
            <tr>
              {value.columns.map((name, column) => (
                <th key={column} className="min-w-40 p-1.5 align-top font-medium sm:min-w-32">
                  <div className="flex items-center gap-1">
                    <Input
                      value={name}
                      maxLength={MAX_CELL}
                      aria-label={`Column ${column + 1} name`}
                      placeholder={column === 0 ? "Size" : "e.g. Chest"}
                      className="bg-background font-medium"
                      onChange={(event) => onChange(setColumn(value, column, event.target.value))}
                      onKeyDown={keepFormOpen}
                    />
                    {value.columns.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground"
                        aria-label={`Remove column ${name.trim() || column + 1}`}
                        onClick={() => onChange(removeColumn(value, column))}
                      >
                        <XIcon aria-hidden />
                      </Button>
                    )}
                  </div>
                </th>
              ))}
              {/* Held at the right edge, so rows can be removed without scrolling across. */}
              <th className="sticky right-0 w-px bg-muted p-1.5">
                <span className="sr-only">Remove row</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {value.rows.map((cells, row) => (
              <tr key={row} className="border-t">
                {cells.map((cell, column) => (
                  <td key={column} className="p-1.5">
                    <Input
                      value={cell}
                      maxLength={MAX_CELL}
                      aria-label={`Row ${row + 1}, ${value.columns[column].trim() || `column ${column + 1}`}`}
                      onChange={(event) => onChange(setCell(value, row, column, event.target.value))}
                      onKeyDown={keepFormOpen}
                    />
                  </td>
                ))}
                <td className="sticky right-0 bg-background p-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground"
                    aria-label={`Remove row ${row + 1}`}
                    onClick={() => onChange(removeRow(value, row))}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={value.rows.length >= MAX_ROWS} onClick={() => onChange(addRow(value))}>
          <PlusIcon aria-hidden />
          Add row
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={value.columns.length >= MAX_COLUMNS}
          onClick={() => onChange(addColumn(value))}
        >
          <PlusIcon aria-hidden />
          Add column
        </Button>
        <ConfirmButton
          type="button"
          variant="ghost"
          className="text-destructive hover:text-destructive sm:ml-auto"
          title="Remove the size guide?"
          description="The whole table is cleared. Nothing changes in the shop until you save."
          confirmLabel="Remove"
          onConfirm={() => onChange(null)}
        >
          <Trash2Icon aria-hidden />
          Remove size guide
        </ConfirmButton>
      </div>
    </div>
  );
}
