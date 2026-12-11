"use client";

import { Loader2Icon } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { apiErrorOf, errorMessage } from "@/lib/errors";
import type { Product, Variant } from "@/lib/types";
import { useAppDispatch } from "@/store";
import { productApi, useSetTrackingMutation } from "../product-api";

/** The most one opening may name (the API's limit). */
export const MAX_OPENING = 100_000;

const label = (variant: Variant) =>
  [variant.size, variant.colour?.name].filter(Boolean).join(" · ") || "No size or colour";

/** Reads the product again, bypassing the cache: tracking changes its version. */
export function useFetchLatestProduct() {
  const dispatch = useAppDispatch();
  return (id: string) =>
    dispatch(productApi.endpoints.getProduct.initiate(id, { subscribe: false, forceRefetch: true })).unwrap();
}

export type StockTrackingProps = {
  /** The saved product, as last read. */
  product: Product;
  /** The form has variants added or removed since it was saved. */
  unsavedVariants: boolean;
  /** Called with the product as read after tracking changed (a new version). */
  onChanged: (latest: Product) => void;
};

/**
 * Starting to count stock asks for each saved variant's opening quantity; it goes in the ledger as
 * an opening. Stopping keeps the counts. Neither touches what is typed in the form.
 */
export function StockTracking({ product, unsavedVariants, onChanged }: StockTrackingProps) {
  const [setTracking] = useSetTrackingMutation();
  const fetchLatest = useFetchLatestProduct();

  if (product.trackStock) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-sm">
          Stock is counted for this product. Change it on the Inventory screen; every change is kept in the ledger.
        </p>
        <ConfirmButton
          type="button"
          tone="default"
          variant="outline"
          title={`Stop counting stock for ${product.title}?`}
          description="The shop stops showing whether it is in stock, and stock can no longer be added or removed. The counts and the ledger are kept, and counting can start again later."
          confirmLabel="Stop counting"
          onConfirm={async () => {
            await setTracking({ id: product.id, enabled: false, openings: [] }).unwrap();
            onChanged(await fetchLatest(product.id));
            toast("Stock is no longer counted");
          }}
        >
          Stop counting stock
        </ConfirmButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <p className="text-sm">
        Stock is not counted. The shop shows this product as available, without a quantity.
      </p>
      <StartTrackingDialog product={product} unsavedVariants={unsavedVariants} onChanged={onChanged} />
    </div>
  );
}

export type StartTrackingDialogProps = {
  product: Pick<Product, "id">;
  unsavedVariants?: boolean;
  onChanged?: (latest: Product) => void;
  /** The trigger's words and, in a list, its fuller name. */
  triggerLabel?: string;
  triggerName?: string;
};

/** Also opened from the inventory, on any untracked row of the product. */
export function StartTrackingDialog({
  product,
  unsavedVariants = false,
  onChanged,
  triggerLabel = "Start counting stock",
  triggerName,
}: StartTrackingDialogProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [setTracking] = useSetTrackingMutation();
  const fetchLatest = useFetchLatestProduct();
  useResetOnHide(() => {
    setOpen(false);
    setFailure(null);
  });

  // The dialog lists the variants as saved now, not as the form or the cache last saw them.
  // `notice` is shown with the list once it has been read; a failed read shows its own error instead.
  const load = async (notice: string | null = null) => {
    setVariants(null);
    setFailure(null);
    try {
      const latest = await fetchLatest(product.id);
      setVariants(latest.variants);
      setQuantities(Object.fromEntries(latest.variants.map((variant) => [variant.id, String(variant.stockOnHand)])));
      setFailure(notice);
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  const invalid = (text: string) => !/^\d+$/.test(text.trim()) || Number(text) > MAX_OPENING;

  const start = async () => {
    if (!variants || busy) return;
    if (variants.some((variant) => invalid(quantities[variant.id] ?? ""))) {
      setFailure(`Enter a whole number from 0 to ${MAX_OPENING.toLocaleString("en-IN")} for every variant.`);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await setTracking({
        id: product.id,
        enabled: true,
        openings: variants.map((variant) => ({ variantId: variant.id, quantity: Number(quantities[variant.id]) })),
      }).unwrap();
      onChanged?.(await fetchLatest(product.id));
      toast("Stock counting started");
      setOpen(false);
    } catch (error) {
      if (apiErrorOf(error)?.fields?.openings || Object.keys(apiErrorOf(error)?.fields ?? {}).some((key) => key.startsWith("openings."))) {
        await load("The product's variants changed while this was open. Check the list below and try again.");
      } else {
        setFailure(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setOpen(next);
        if (next) void load();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="self-start" aria-label={triggerName}>
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Start counting stock</DialogTitle>
          <DialogDescription>
            How many of each are in the shop now? Each figure is recorded in the ledger as the opening stock.
          </DialogDescription>
        </DialogHeader>
        {unsavedVariants && (
          <FormAlert tone="warning">
            Variants you have added or removed but not saved are not listed. Variants added later start at 0; add their
            stock on the Inventory screen.
          </FormAlert>
        )}
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {variants === null && !failure ? (
            <div className="flex flex-col gap-3" aria-busy>
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-10" />
              ))}
            </div>
          ) : (
            <ul className="flex flex-col divide-y">
              {(variants ?? []).map((variant) => {
                const text = quantities[variant.id] ?? "";
                return (
                  <li key={variant.id} className="flex items-center justify-between gap-4 py-2">
                    <label htmlFor={`${id}-${variant.id}`} className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{label(variant)}</span>
                      <span className="truncate font-mono text-xs text-muted-foreground">
                        {variant.sku}
                        {!variant.active && " · not in the shop"}
                      </span>
                    </label>
                    <Input
                      id={`${id}-${variant.id}`}
                      value={text}
                      onChange={(event) => setQuantities({ ...quantities, [variant.id]: event.target.value })}
                      onFocus={(event) => event.target.select()}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-invalid={failure !== null && invalid(text)}
                      className="w-24 shrink-0 text-right tabular-nums"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {failure && <FormAlert>{failure}</FormAlert>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          {failure && variants === null ? (
            <Button type="button" onClick={() => void load()}>
              Try again
            </Button>
          ) : (
            <Button type="button" disabled={busy || variants === null} aria-busy={busy} onClick={() => void start()}>
              {busy && <Loader2Icon className="animate-spin" aria-hidden />}
              Start counting
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
