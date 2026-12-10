import { cn } from "@/lib/utils";

/** One of the shop's own colours: data, not interface colour. Always beside its name. */
export function ColourSwatch({ hex, className }: { hex: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-5 shrink-0 rounded-md border border-input", className)}
      style={{ backgroundColor: hex }}
    />
  );
}
