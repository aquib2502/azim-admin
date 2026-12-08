import { CircleAlertIcon, ClockIcon, TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type FormAlertProps = {
  /** error: something failed. warning: wait or take care (rate limit, unsaved changes). */
  tone?: "error" | "warning";
  icon?: "alert" | "clock";
  children: ReactNode;
  className?: string;
};

/**
 * A message about the whole form, above its submit button: `fields[""]`, a refusal, a rate limit.
 * Field messages go beside their field (FieldError) instead. Colour is always paired with an icon.
 */
export function FormAlert({ tone = "error", icon, children, className }: FormAlertProps) {
  const Icon = icon === "clock" ? ClockIcon : tone === "warning" ? TriangleAlertIcon : CircleAlertIcon;
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm",
        tone === "error"
          ? "border-destructive/25 bg-destructive-surface text-destructive"
          : "border-warning-border bg-warning-surface text-warning",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
