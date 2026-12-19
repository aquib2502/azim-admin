"use client";

import { ChevronRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

/**
 * Settings most people never change, folded away. The fields stay in the form while closed, and it
 * opens by itself when one of them needs attention.
 */
export function MoreOptions({
  label = "More options",
  hint,
  attention = false,
  children,
}: {
  label?: string;
  hint?: string;
  /** A field inside has an error. */
  attention?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="group min-w-0 rounded-lg border" open={open || attention}>
      <summary
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden"
        onClick={(event) => {
          event.preventDefault();
          setOpen(!(open || attention));
        }}
      >
        <ChevronRightIcon className="size-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden />
        <span className="flex flex-col">
          {label}
          {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
        </span>
      </summary>
      <div className="flex min-w-0 flex-col gap-4 border-t p-4">{children}</div>
    </details>
  );
}
