import { useId, type ReactNode } from "react";
import { cn } from "cn";

/** One ruled block with its own heading. A screen reader can jump between them by name. */
export function Panel({
  title,
  note,
  children,
  className,
}: {
  title: string;
  /** What the figures cover, when the title alone does not say. */
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col rounded-lg border", className)}>
      <div className="border-b px-4 py-3">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>
);

/** A link in a list: a full-height tap target that reads as a link on hover. */
export const ROW_LINK = "font-medium break-words underline-offset-4 hover:underline";
/** The way on from a block, along its foot. */
export const FOOT_LINK =
  "mt-auto flex min-h-11 items-center gap-1.5 border-t px-4 text-sm font-medium underline-offset-4 hover:underline md:min-h-10";
