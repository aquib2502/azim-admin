"use client";

import { Loader2Icon } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useFetchLatestProduct } from "@/features/catalog/components/stock-tracking";
import { apiErrorOf, errorMessage } from "@/lib/errors";
import type { InventoryRow } from "@/lib/types";
import { useUpdateVariantMutation } from "../api";
import { MAX_QUANTITY, rowName } from "../stock-values";

/**
 * The variant's own low stock level; empty means the shop's standard one. The inventory row only
 * carries the level in force, so the variant's own is read from its product first.
 */
export function ThresholdDialog({ variant, onClose }: { variant: InventoryRow; onClose: () => void }) {
  const id = useId();
  const fetchLatest = useFetchLatestProduct();
  const [update, saving] = useUpdateVariantMutation();
  const [saved, setSaved] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let wanted = true;
    fetchLatest(variant.productId).then(
      (product) => {
        const own = product.variants.find((item) => item.id === variant.variantId)?.lowStockThreshold;
        if (!wanted) return;
        const value = own === null || own === undefined ? "" : String(own);
        setSaved(value);
        setText(value);
      },
      (error: unknown) => {
        if (wanted) setFailure(errorMessage(error));
      },
    );
    return () => {
      wanted = false;
    };
    // Read once per opening (and per "Try again"); fetchLatest is a new function every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, variant.productId, variant.variantId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saved === null || saving.isLoading) return;
    const typed = text.trim();
    if (typed !== "" && (!/^\d+$/.test(typed) || Number(typed) > MAX_QUANTITY)) {
      setFieldError(`Enter a whole number from 0 to ${MAX_QUANTITY.toLocaleString("en-IN")}, or leave it empty.`);
      return;
    }
    setFieldError(null);
    setFailure(null);
    const next = typed === "" ? "" : String(Number(typed));
    if (next === saved) return onClose();
    try {
      await update({
        variantId: variant.variantId,
        productId: variant.productId,
        changes: { lowStockThreshold: next === "" ? null : Number(next) },
      }).unwrap();
      toast(`Low stock warning saved for ${rowName(variant)}`);
      onClose();
    } catch (error) {
      const message = apiErrorOf(error)?.fields?.lowStockThreshold;
      if (message) setFieldError(message);
      else setFailure(errorMessage(error));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving.isLoading && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="pr-8">
          <DialogTitle>Low stock warning</DialogTitle>
          <DialogDescription>
            <span className="font-medium break-words text-foreground">{rowName(variant)}</span>
            <span className="block">You are warned when {variant.threshold} or fewer are left.</span>
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <Field data-invalid={fieldError !== null}>
            <FieldLabel htmlFor={`${id}-level`}>Warn me when this many are left</FieldLabel>
            {saved === null ? (
              <Input id={`${id}-level`} disabled value="" placeholder={failure ? "" : "Reading…"} readOnly />
            ) : (
              <Input
                id={`${id}-level`}
                value={text}
                onChange={(event) => setText(event.target.value)}
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                aria-invalid={fieldError !== null}
              />
            )}
            <FieldDescription>Leave it empty to use your usual number from Settings.</FieldDescription>
            {fieldError && <FieldError>{fieldError}</FieldError>}
          </Field>
          {failure && <FormAlert>{failure}</FormAlert>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving.isLoading} onClick={onClose}>
              Cancel
            </Button>
            {saved === null && failure ? (
              <Button
                type="button"
                onClick={() => {
                  setFailure(null);
                  setAttempt((value) => value + 1);
                }}
              >
                Try again
              </Button>
            ) : (
              <Button type="submit" disabled={saved === null || saving.isLoading} aria-busy={saving.isLoading}>
                {saving.isLoading && <Loader2Icon className="animate-spin" aria-hidden />}
                Save warning
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
