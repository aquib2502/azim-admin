import { Loader2Icon, TriangleAlertIcon } from "lucide-react";
import { GuardedLink } from "@/components/layout/leave-guard";
import { Button } from "@/components/ui/button";

type SaveBarProps = {
  dirty: boolean;
  saving: boolean;
  /** The primary button: "Save section". */
  label: string;
  /** Where Cancel goes; no Cancel without it. */
  cancelHref?: string;
};

/** The bar that stays at the bottom of a long form. */
export function SaveBar({ dirty, saving, label, cancelHref }: SaveBarProps) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:-mx-6 md:px-6">
      <p className="flex items-center gap-2 text-sm text-warning empty:hidden sm:min-h-5 sm:empty:flex" aria-live="polite">
        {dirty && (
          <>
            <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
            Unsaved changes
          </>
        )}
      </p>
      {/* Side by side on phones too, so the bar stays one row of buttons high. */}
      <div className={cancelHref ? "grid grid-cols-2 gap-2 sm:flex" : "grid gap-2 sm:flex"}>
        {cancelHref && (
          <Button asChild variant="outline">
            <GuardedLink href={cancelHref}>Cancel</GuardedLink>
          </Button>
        )}
        <Button type="submit" disabled={saving} aria-busy={saving}>
          {saving && <Loader2Icon className="animate-spin" aria-hidden />}
          {label}
        </Button>
      </div>
    </div>
  );
}
