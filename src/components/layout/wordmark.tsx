import { cn } from "@/lib/utils";

/** The shop's name as the panel's mark. Text, not an image: there is no logo file yet. */
export function Wordmark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("flex items-baseline gap-2 whitespace-nowrap", className)}>
      <span className={cn("text-[15px] font-semibold tracking-tight", inverted ? "text-white" : "text-foreground")}>
        Azim &amp; Co.
      </span>
      <span className={cn("text-xs", inverted ? "text-white/60" : "text-muted-foreground")}>Admin</span>
    </span>
  );
}
