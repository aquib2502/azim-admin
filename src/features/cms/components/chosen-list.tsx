import { ArrowDownIcon, ArrowUpIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

type OrderButtonsProps = {
  /** Names the row in the buttons' labels. */
  name: string;
  index: number;
  count: number;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
};

/** Move up, move down, take out. */
export function OrderButtons({ name, index, count, onMove, onRemove }: OrderButtonsProps) {
  return (
    <div className="flex shrink-0 gap-2 sm:gap-1">
      <Button type="button" variant="outline" size="icon" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        <ArrowUpIcon aria-hidden />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`Move ${name} down`}
        disabled={index >= count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDownIcon aria-hidden />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${name}`} onClick={onRemove}>
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}

/** Why the website will not show something. Warning colours, with words and an icon. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-start gap-1.5 text-sm text-warning">
      <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  );
}

/** A ruled list of chosen things, in website order. */
export function ChosenList({ children }: { children: ReactNode }) {
  return <ol className="flex min-w-0 flex-col divide-y rounded-lg border">{children}</ol>;
}

type ChosenRowProps = {
  picture?: ReactNode;
  title: ReactNode;
  note?: ReactNode;
  buttons: ReactNode;
  /** Settings of this one entry, under it. */
  children?: ReactNode;
};

export function ChosenRow({ picture, title, note, buttons, children }: ChosenRowProps) {
  return (
    <li className="flex min-w-0 flex-col gap-3 p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-3 sm:flex-nowrap">
        {picture && <div className="size-12 shrink-0 overflow-hidden rounded-md border bg-muted">{picture}</div>}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-medium break-words">{title}</span>
          {note}
        </div>
        {/* A line of their own on phones, so the name keeps its width. */}
        <div className="flex w-full justify-end sm:w-auto">{buttons}</div>
      </div>
      {children}
    </li>
  );
}
