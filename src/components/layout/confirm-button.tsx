"use client";

import { Loader2Icon } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

export type ConfirmButtonProps = Omit<ComponentProps<typeof Button>, "onClick" | "asChild" | "title"> & {
  /** A question naming the thing: "Delete the colour Black?" */
  title: string;
  /** What happens, and whether it can be undone. */
  description: ReactNode;
  /**
   * Runs once per confirmation. Throw (e.g. `.unwrap()` an RTK mutation) to keep the dialog open:
   * the error's message is shown inside it, so an IN_USE refusal explains itself.
   */
  onConfirm: () => Promise<unknown> | unknown;
  /** Defaults to "Delete". */
  confirmLabel?: string;
  /** Destructive (default) or a plain confirmation. */
  tone?: "destructive" | "default";
  /** The trigger's content. Icon-only triggers need an aria-label. */
  children: ReactNode;
};

/** A button that asks before doing something that cannot be undone. Uses AlertDialog. */
export function ConfirmButton({
  title,
  description,
  onConfirm,
  confirmLabel = "Delete",
  tone = "destructive",
  children,
  variant = tone === "destructive" ? "outline" : "default",
  ...triggerProps
}: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Leaving the screen (Back, say) must not leave the question, or an old refusal, waiting there.
  useResetOnHide(() => {
    setOpen(false);
    setFailure(null);
  });

  const confirm = async () => {
    if (pending) return;
    setPending(true);
    setFailure(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        // On opening too: a refusal can arrive after the dialog was closed from outside.
        setFailure(null);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant={variant} {...triggerProps}>
          {children}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {failure && (
          <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive">
            {failure}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <Button
            onClick={confirm}
            disabled={pending}
            aria-busy={pending}
            className={cn(tone === "destructive" && "bg-destructive text-white hover:bg-destructive/90")}
          >
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
