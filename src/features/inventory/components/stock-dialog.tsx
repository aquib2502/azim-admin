"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, Loader2Icon } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { applyFieldErrors, errorCode, errorMessage } from "@/lib/errors";
import type { InventoryRow, MovementReason, StockInput } from "@/lib/types";
import { useAppStore } from "@/store";
import { useApplyStockMutation, useGetStockRowQuery } from "../api";
import {
  MAX_NOTE,
  newRequestId,
  outcomeOf,
  parseQuantity,
  previewStock,
  REASON_LABELS,
  REASONS,
  rowName,
  stockInput,
  type StockMode,
} from "../stock-values";

const COPY: Record<StockMode, { title: string; quantity: string; submit: (quantity: number) => string }> = {
  add: { title: "Add stock", quantity: "How many to add", submit: (n) => `Add ${n}` },
  remove: { title: "Remove stock", quantity: "How many to remove", submit: (n) => `Remove ${n}` },
  set: { title: "Correct the count", quantity: "How many there really are", submit: (n) => `Set to ${n}` },
};

const done: Record<StockMode, (quantity: number, name: string) => string> = {
  add: (quantity, name) => `Added ${quantity} to ${name}`,
  remove: (quantity, name) => `Removed ${quantity} from ${name}`,
  set: (quantity, name) => `Set ${name} to ${quantity}`,
};

const schema = (mode: StockMode) =>
  z.object({
    quantity: z.string().superRefine((text, context) => {
      const parsed = parseQuantity(mode, text);
      if ("error" in parsed) context.addIssue({ code: "custom", message: parsed.error });
    }),
    reason: z.string(),
    note: z.string().trim().max(MAX_NOTE, `Use at most ${MAX_NOTE} characters.`),
  });
type Values = { quantity: string; reason: string; note: string };

const mayHaveSaved = (name: string) =>
  `${name}: the stock change may or may not have been saved. Check Stock history before entering it again.`;

export type StockDialogProps = {
  variant: InventoryRow;
  mode: StockMode;
  onClose: () => void;
  /** A save for this variant started or finished, even if the dialog is gone by then. */
  onSaving?: (variantId: string, saving: boolean) => void;
};

/**
 * One stock change. Mount a new one for each opening: its request id lasts as long as it does, so
 * the API counts a repeat of the same entry once. Ledger rows cannot be erased, hence the care:
 * the stock is read afresh, the button names the figure, and after an answer is lost the entry is
 * locked and can only be sent again unchanged.
 */
export function StockDialog({ variant, mode, onClose, onSaving }: StockDialogProps) {
  const id = useId();
  const copy = COPY[mode];
  const name = rowName(variant);
  const [opening] = useState(newRequestId);
  const [requestId, setRequestId] = useState(opening);
  const stock = useGetStockRowQuery({ variantId: variant.variantId, sku: variant.sku, opening });
  const [apply] = useApplyStockMutation();
  const form = useForm<Values>({
    resolver: zodResolver(schema(mode)),
    defaultValues: { quantity: "", reason: REASONS[mode][0], note: "" },
  });
  const text = useWatch({ control: form.control, name: "quantity" });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /**
   * The request whose answer was lost: it may be in the ledger already. `readAt` is when the stock
   * was last read before it was sent, so that figure is never shown as the stock now.
   */
  const [unsure, setUnsure] = useState<{ input: StockInput; readAt: number } | null>(null);
  // The same, for the moment the dialog goes away.
  const lost = useRef(false);
  const settle = (next: { input: StockInput; readAt: number } | null) => {
    lost.current = next !== null;
    setUnsure(next);
  };
  const warning = `stock-unsure-${opening}`;
  const busy = useRef(false);
  // False once the dialog is closed or its screen left: a late answer then only says what happened.
  const alive = useRef(true);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Leaving takes the retry with it, and the next entry counts as a new one.
      if (lost.current) toast.error(mayHaveSaved(name), { id: warning, duration: 20_000 });
    };
  }, [name, warning]);

  const store = useAppStore();
  const guarded = saving || unsure !== null;
  useEffect(() => {
    if (!guarded) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const { auth } = store.getState();
      // The panel's own reload (another admin) and logout must go through.
      if (auth.accountChanged || auth.signedOut) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [guarded, store]);

  const row = stock.currentData;
  // A figure left over from before a failed read is not the current one.
  const current = !stock.error && row && row.trackStock ? row.stockOnHand : null;
  const preview = current === null ? { next: null } : previewStock(mode, current, text);
  const parsed = parseQuantity(mode, text);
  // Setting the figure already there is not sent, but may be pressed: the stock may have moved since.
  const same = mode === "set" && current !== null && "quantity" in parsed && parsed.quantity === current;
  const submitLabel = unsure
    ? "Try again"
    : (preview.next !== null || same) && "quantity" in parsed
      ? copy.submit(parsed.quantity)
      : copy.title;

  /** One save at a time, counting the look at the stock that comes before it. */
  const exclusively = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFailure(null);
    onSaving?.(variant.variantId, true);
    try {
      await work();
    } finally {
      busy.current = false;
      onSaving?.(variant.variantId, false);
      if (alive.current) setSaving(false);
    }
  };

  const send = async (input: StockInput, readAt: number) => {
    const again = lost.current;
    try {
      const result = await apply({ variantId: variant.variantId, productId: variant.productId, input }).unwrap();
      settle(null);
      toast.dismiss(warning);
      const what = done[input.mode](input.quantity, name);
      if (result.movement === null) toast(`${name} already had ${result.stockOnHand}. Nothing was recorded`);
      else if (again) toast(`Saved once: ${what}, leaving ${result.stockOnHand}`);
      else toast(`${what}. Stock is now ${result.stockOnHand}`);
      if (alive.current) onClose();
    } catch (error) {
      const refused = outcomeOf(error) === "refused";
      const code = errorCode(error);
      // A retry turned away at the door: the API has not said whether the first one went in.
      const unanswered =
        again && refused && (code === "UNAUTHENTICATED" || code === "CSRF" || code === "RATE_LIMITED" || code === null);
      if (!alive.current) {
        toast.error(refused && !unanswered ? `${name}: not saved. ${errorMessage(error)}` : mayHaveSaved(name), {
          id: warning,
          duration: 20_000,
        });
        return;
      }
      if (!refused) {
        settle({ input, readAt });
      } else if (unanswered) {
        setFailure(errorMessage(error));
      } else {
        settle(null);
        if (code === "CONFLICT") {
          setRequestId(newRequestId());
          form.resetField("quantity");
          setFailure(
            "An earlier try was already saved, so this one was not. Check the current stock before changing it again.",
          );
        } else if (code === "INSUFFICIENT_STOCK") {
          setFailure(`Not saved. The stock changed while this was open: ${errorMessage(error)}.`);
        } else if (code === "UNAUTHENTICATED") {
          setFailure("You were logged out, so nothing was saved. Log in, then save again.");
        } else {
          setFailure(applyFieldErrors(form, error));
        }
      }
    }
  };

  /** Reads the stock once more and sends only if it is still the figure the admin was looking at. */
  const checkThenSend = async (values: Values, seen: number) => {
    const read = await stock.refetch();
    const latest = read.data;
    if (!alive.current) {
      toast.error(`${name}: not saved. The screen was left before it was sent.`, { duration: 20_000 });
      return;
    }
    // A failed read, a variant that has gone or stopped being tracked: the dialog says which.
    if (read.error || !latest || !latest.trackStock) return;
    if (latest.stockOnHand !== seen) {
      setFailure(
        `Not saved yet. The stock changed while this was open: it is now ${latest.stockOnHand}, not ${seen}. Check the figures, then press again.`,
      );
      return;
    }
    const quantity = parseQuantity(mode, values.quantity);
    if (previewStock(mode, latest.stockOnHand, values.quantity).next === null || !("quantity" in quantity)) return;
    await send(
      stockInput(mode, quantity.quantity, values.reason as MovementReason, values.note, requestId),
      read.fulfilledTimeStamp ?? 0,
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A lost one goes again exactly as it was; today's figures must not stop it.
    if (unsure) return void exclusively(() => send(unsure.input, unsure.readAt));
    void form.handleSubmit(async (values) => {
      if (current === null || stock.isFetching) return;
      await exclusively(() => checkThenSend(values, current));
    })(event);
  };

  /** What the stock reads since a lost save; the figure from before it says nothing. */
  const since =
    unsure === null
      ? null
      : stock.isFetching
        ? "Reading the current stock…"
        : current !== null && (stock.fulfilledTimeStamp ?? 0) > unsure.readAt
          ? `The stock reads ${current} now.`
          : "The stock cannot be read.";

  const unavailable = stock.error
    ? errorMessage(stock.error)
    : row === null
      ? "This item is no longer there. Close this and look at the list again."
      : row && !row.trackStock
        ? "Stock is no longer counted for this product."
        : null;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy.current && onClose()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
        // A stray tap outside must not throw away the entry, or the means to send it again.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            <span className="font-medium break-words text-foreground">{name}</span>
            <span className="block font-mono text-xs">{variant.sku}</span>
          </DialogDescription>
        </DialogHeader>

        <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
          <output className="block rounded-lg border bg-muted/50 px-3 py-2.5" aria-live="polite">
            {unsure ? (
              <span className="text-sm text-muted-foreground">{since}</span>
            ) : current === null ? (
              <span className="text-sm text-muted-foreground">
                {unavailable ? "Current stock unknown." : "Reading the current stock…"}
              </span>
            ) : (
              <span className="flex items-baseline gap-3 text-muted-foreground">
                <span>
                  Current <strong className="text-2xl font-semibold text-foreground">{current}</strong>
                </span>
                <ArrowRightIcon className="size-4 self-center" aria-hidden />
                <span className="sr-only"> → </span>
                <span>
                  New <strong className="text-2xl font-semibold text-foreground">{preview.next ?? "–"}</strong>
                </span>
              </span>
            )}
          </output>

          {!unsure && unavailable && (
            <FormAlert>
              {unavailable}
              {Boolean(stock.error) && (
                <Button type="button" variant="outline" size="sm" className="mt-2 flex" onClick={() => void stock.refetch()}>
                  Read it again
                </Button>
              )}
            </FormAlert>
          )}

          <fieldset disabled={saving || unsure !== null} className="min-w-0">
            <FieldGroup className="gap-4">
              <Controller
                name="quantity"
                control={form.control}
                render={({ field, fieldState }) => {
                  const message = fieldState.error?.message ?? (unsure ? undefined : preview.error);
                  return (
                    <Field data-invalid={Boolean(message)}>
                      <FieldLabel htmlFor={`${id}-quantity`}>{copy.quantity}</FieldLabel>
                      <Input
                        {...field}
                        id={`${id}-quantity`}
                        inputMode="numeric"
                        autoComplete="off"
                        aria-invalid={Boolean(message)}
                      />
                      {message && <FieldError>{message}</FieldError>}
                    </Field>
                  );
                }}
              />
              <Controller
                name="reason"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={`${id}-reason`}>Why?</FieldLabel>
                    <NativeSelect {...field} id={`${id}-reason`} aria-invalid={fieldState.invalid}>
                      {REASONS[mode].map((reason) => (
                        <option key={reason} value={reason}>
                          {REASON_LABELS[reason]}
                        </option>
                      ))}
                    </NativeSelect>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <Controller
                name="note"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={`${id}-note`}>Note (optional)</FieldLabel>
                    <Textarea
                      {...field}
                      id={`${id}-note`}
                      maxLength={MAX_NOTE}
                      rows={2}
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </FieldGroup>
          </fieldset>

          {unsure && (
            <FormAlert tone="warning">
              No answer came back, so this may or may not have been saved. Try again: it will not be counted twice. If you
              close this instead, check Stock history before entering it again.
            </FormAlert>
          )}
          {failure && <FormAlert>{failure}</FormAlert>}
          {!failure && !unsure && (
            <p className="text-xs text-muted-foreground">This is kept in Stock history and cannot be erased.</p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              {unsure ? "Close" : "Cancel"}
            </Button>
            <Button
              type="submit"
              disabled={
                saving || (!unsure && (current === null || stock.isFetching || (Boolean(preview.error) && !same)))
              }
              aria-busy={saving}
            >
              {saving && <Loader2Icon className="animate-spin" aria-hidden />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
