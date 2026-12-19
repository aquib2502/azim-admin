"use client";

import { ArrowDownIcon, ArrowUpIcon, LockIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useFormState, useWatch, type UseFormReturn } from "react-hook-form";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { MoreOptions } from "@/components/forms/more-options";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { discountedPaise, formatRupees, paiseToRupees, rupeesToPaise } from "@/lib/money";
import type { Colour, Id } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  MAX_VARIANTS,
  buildVariants,
  newVariant,
  orderSizes,
  parseSizes,
  type ProductValues,
  type VariantRow,
} from "../product-values";
import { ColourForm } from "./colour-form";
import { ColourSwatch } from "./colour-swatch";

type Form = UseFormReturn<ProductValues>;

export type VariantGridProps = {
  form: Form;
  colours: Colour[];
  /** Stock is counted for this product: show each variant's stock and low stock alert. */
  trackStock: boolean;
  /** The first column of the category's size guide, when it has one. */
  guideSizes: string[];
};

/** Desktop columns, with and without the stock columns. Phones show each variant as a block. */
const COLUMNS = {
  plain: "lg:grid-cols-[4.75rem_minmax(5rem,1fr)_minmax(8rem,1.3fr)_minmax(6.5rem,1fr)_minmax(6.5rem,1fr)_4rem_2.5rem]",
  tracked:
    "lg:grid-cols-[4.75rem_minmax(5rem,1fr)_minmax(8rem,1.3fr)_minmax(6.5rem,1fr)_minmax(6.5rem,1fr)_minmax(5rem,0.8fr)_4rem_4rem_2.5rem]",
};

export function VariantGrid({ form, colours, trackStock, guideSizes }: VariantGridProps) {
  const rows = useWatch({ control: form.control, name: "variants" });
  const { errors, isSubmitted } = useFormState({ control: form.control, name: "variants" });
  const setRows = (next: VariantRow[]) =>
    form.setValue("variants", next, { shouldDirty: true, shouldValidate: isSubmitted });

  const move = (index: number, delta: -1 | 1) => {
    const next = [...rows];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    setRows(next);
  };

  const listError = errors.variants?.message ?? errors.variants?.root?.message;
  const columns = trackStock ? COLUMNS.tracked : COLUMNS.plain;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <VariantMaker rows={rows} colours={colours} guideSizes={guideSizes} onMake={setRows} />
      <FillAll rows={rows} onFill={setRows} />

      {(rows.some((row) => row.hasHistory) || trackStock) && (
        <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
          {rows.some((row) => row.hasHistory) && (
            <p className="flex items-start gap-2">
              <LockIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                Items with stock history keep their size and colour and cannot be removed. To stop selling one,
                switch it off; for a different size or colour, add a new one.
              </span>
            </p>
          )}
          {trackStock && <p>Warn at: leave it blank to use your usual number from Settings.</p>}
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-3 lg:gap-0 lg:rounded-lg lg:border">
        <div
          aria-hidden
          className={cn(
            "hidden items-end gap-3 rounded-t-lg border-b bg-muted/60 px-3 py-2 text-xs font-medium text-muted-foreground lg:grid",
            columns,
          )}
        >
          <span>Move</span>
          <span>Size</span>
          <span>Colour</span>
          <span className="text-right">Price (₹)</span>
          <span className="text-right">Sale price (₹)</span>
          {trackStock && <span className="text-right">Warn at</span>}
          {trackStock && <span className="text-right">In stock</span>}
          <span>Show</span>
          <span className="sr-only">Remove</span>
        </div>
        {rows.map((row, index) => (
          <VariantEditor
            key={row.key}
            form={form}
            index={index}
            row={row}
            total={rows.length}
            colours={colours}
            trackStock={trackStock}
            columns={columns}
            onMove={(delta) => move(index, delta)}
            onRemove={() => setRows(rows.filter((other) => other.key !== row.key))}
          />
        ))}
      </div>

      {listError && <FieldError>{listError}</FieldError>}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={rows.length >= MAX_VARIANTS}
          onClick={() => setRows([...rows, newVariant()])}
        >
          <PlusIcon aria-hidden />
          Add one by hand
        </Button>
        <p className="text-sm text-muted-foreground">
          The website lists them in this order. A blank price shows as &ldquo;Price on request&rdquo;.
        </p>
      </div>
    </div>
  );
}

function variantName(row: VariantRow, colours: Colour[]) {
  const colour = colours.find((item) => item.id === row.colourId)?.name;
  return [row.size?.trim() || null, colour].filter(Boolean).join(" · ") || "No size or colour";
}

type VariantEditorProps = {
  form: Form;
  index: number;
  row: VariantRow;
  total: number;
  colours: Colour[];
  trackStock: boolean;
  columns: string;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
};

function VariantEditor({ form, index, row, total, colours, trackStock, columns, onMove, onRemove }: VariantEditorProps) {
  const id = useId();
  const name = variantName(row, colours);
  const path = `variants.${index}` as const;
  const locked = row.hasHistory;
  const lockNote = `${id}-locked`;

  const label = (field: string, text: string) => (
    <label htmlFor={`${id}-${field}`} className="text-sm font-medium lg:sr-only">
      {text}
    </label>
  );

  return (
    <div
      role="group"
      aria-label={`Option ${index + 1}: ${name}`}
      className={cn(
        "grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 rounded-lg border p-3 lg:items-start lg:gap-y-1 lg:rounded-none lg:border-0 lg:border-b lg:px-3 lg:py-2 lg:last:border-b-0",
        columns,
        !row.active && "bg-muted/40",
      )}
    >
      {/* Phones: the variant's name and its order and remove buttons head the block. */}
      <div className="col-span-2 flex items-center justify-between gap-2 lg:col-span-1 lg:order-none lg:pt-0">
        <p className="min-w-0 truncate text-sm font-medium lg:hidden">
          {name}
          {!row.active && <span className="font-normal text-muted-foreground"> · hidden</span>}
        </p>
        <span className="flex shrink-0 gap-2 lg:gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Move ${name} up`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUpIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Move ${name} down`}
            disabled={index === total - 1}
            onClick={() => onMove(1)}
          >
            <ArrowDownIcon aria-hidden />
          </Button>
          <RemoveButton className="lg:hidden" name={name} locked={locked} onRemove={onRemove} />
        </span>
      </div>

      <Controller
        name={`${path}.size`}
        control={form.control}
        render={({ field, fieldState }) => (
          <div className="flex min-w-0 flex-col gap-1.5">
            {label("size", "Size")}
            <Input
              ref={field.ref}
              id={`${id}-size`}
              name={field.name}
              value={field.value ?? ""}
              onChange={(event) => field.onChange(event.target.value === "" ? null : event.target.value)}
              onBlur={field.onBlur}
              maxLength={50}
              autoComplete="off"
              disabled={locked}
              aria-describedby={locked ? lockNote : undefined}
              aria-invalid={fieldState.invalid}
              aria-label={`Size of option ${index + 1}`}
            />
            {row.sku && <span className="truncate font-mono text-xs text-muted-foreground">{row.sku}</span>}
            <FieldError errors={[fieldState.error]} />
          </div>
        )}
      />

      <Controller
        name={`${path}.colourId`}
        control={form.control}
        render={({ field, fieldState }) => (
          <div className="flex min-w-0 flex-col gap-1.5">
            {label("colour", "Colour")}
            <span className="flex min-w-0 items-center gap-2">
              {colours.find((colour) => colour.id === field.value) && (
                <ColourSwatch hex={colours.find((colour) => colour.id === field.value)!.hex} />
              )}
              <NativeSelect
                ref={field.ref}
                id={`${id}-colour`}
                className="flex-1"
                name={field.name}
                value={field.value ?? ""}
                onChange={(event) => field.onChange(event.target.value || null)}
                onBlur={field.onBlur}
                disabled={locked}
                aria-describedby={locked ? lockNote : undefined}
                aria-invalid={fieldState.invalid}
                aria-label={`Colour of option ${index + 1}`}
              >
                <option value="">No colour</option>
                {colours.map((colour) => (
                  <option key={colour.id} value={colour.id}>
                    {colour.name}
                  </option>
                ))}
              </NativeSelect>
            </span>
            <FieldError errors={[fieldState.error]} />
          </div>
        )}
      />

      {(["price", "salePrice"] as const).map((field) => (
        <Controller
          key={field}
          name={`${path}.${field}`}
          control={form.control}
          render={({ field: input, fieldState }) => (
            <div className="flex min-w-0 flex-col gap-1.5">
              {label(field, field === "price" ? "Price (₹)" : "Sale price (₹)")}
              <Input
                {...input}
                id={`${id}-${field}`}
                inputMode="decimal"
                autoComplete="off"
                className="text-right tabular-nums"
                aria-invalid={fieldState.invalid}
                aria-label={`${field === "price" ? "Price" : "Sale price"} of option ${index + 1}, in rupees`}
              />
              <FieldError errors={[fieldState.error]} />
            </div>
          )}
        />
      ))}

      {trackStock && (
        <>
          <Controller
            name={`${path}.lowStockThreshold`}
            control={form.control}
            render={({ field, fieldState }) => (
              <div className="flex min-w-0 flex-col gap-1.5">
                {label("threshold", "Warn at")}
                <Input
                  {...field}
                  id={`${id}-threshold`}
                  inputMode="numeric"
                  autoComplete="off"
                  className="text-right tabular-nums"
                  aria-invalid={fieldState.invalid}
                  aria-label={`Warn at, option ${index + 1}; blank uses your usual number`}
                />
                <FieldError errors={[fieldState.error]} />
              </div>
            )}
          />
          <div className="flex min-w-0 flex-col gap-1.5 lg:h-8 lg:justify-center lg:text-right">
            <span className="text-sm font-medium lg:sr-only">In stock</span>
            <span className="text-sm tabular-nums">{row.id ? row.stockOnHand : "Not saved"}</span>
          </div>
        </>
      )}

      <Controller
        name={`${path}.active`}
        control={form.control}
        render={({ field }) => (
          <div className="col-span-2 flex items-center gap-3 lg:col-span-1 lg:h-8">
            <Switch
              ref={field.ref}
              id={`${id}-active`}
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-label={`Sell ${name} on the website`}
            />
            <label htmlFor={`${id}-active`} className="text-sm lg:sr-only">
              Shown on website
            </label>
          </div>
        )}
      />

      <RemoveButton className="hidden lg:inline-flex" name={name} locked={locked} onRemove={onRemove} />

      {locked && (
        <p id={lockNote} className="col-span-full flex items-center gap-2 text-xs text-muted-foreground">
          <LockIcon className="size-3.5 shrink-0" aria-hidden />
          {row.active
            ? "Stock history: size and colour fixed, cannot be removed. Switch it off to stop selling it."
            : "Stock history: size and colour fixed, cannot be removed."}
        </p>
      )}
    </div>
  );
}

function RemoveButton({
  name,
  locked,
  onRemove,
  className,
}: {
  name: string;
  locked: boolean;
  onRemove: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      aria-label={locked ? `${name} has stock history and cannot be removed` : `Remove ${name}`}
      disabled={locked}
      onClick={onRemove}
    >
      <Trash2Icon aria-hidden />
    </Button>
  );
}

/** Makes the rows for every size with every colour (buildVariants), asking first if rows would go. */
function VariantMaker({
  rows,
  colours,
  guideSizes,
  onMake,
}: {
  rows: VariantRow[];
  colours: Colour[];
  guideSizes: string[];
  onMake: (rows: VariantRow[]) => void;
}) {
  const id = useId();
  const [adding, setAdding] = useState(false);
  useResetOnHide(() => setAdding(false));
  const [sizesText, setSizesText] = useState(() =>
    orderSizes(rows.flatMap((row) => (row.size?.trim() ? [row.size.trim()] : []))).join(", "),
  );
  const [chosen, setChosen] = useState<Id[]>(() => [
    ...new Set(rows.flatMap((row) => (row.colourId ? [row.colourId] : []))),
  ]);

  const sizes = orderSizes(parseSizes(sizesText));
  // Colours in the colour list's order, so the grid reads the same way every time.
  const colourIds = colours.filter((colour) => chosen.includes(colour.id)).map((colour) => colour.id);
  const result = buildVariants(sizes, colourIds, rows);
  const removed = rows.filter((row) => !result.includes(row));
  const unchanged = result.length === rows.length && result.every((row, index) => row === rows[index]);
  const tooMany = result.length > MAX_VARIANTS;

  const summary = `${result.length} ${result.length === 1 ? "item" : "items"}${
    sizes.length && colourIds.length ? `: ${sizes.length} ${sizes.length === 1 ? "size" : "sizes"} × ${colourIds.length} ${colourIds.length === 1 ? "colour" : "colours"}` : ""
  }`;

  const make = () => {
    onMake(result);
    setSizesText(sizes.join(", "));
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-lg border bg-muted/40 p-4">
      <legend className="sr-only">Choose sizes and colours</legend>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={`${id}-sizes`} className="text-sm font-medium">
            1. Which sizes do you have?
          </label>
          <Input
            id={`${id}-sizes`}
            value={sizesText}
            onChange={(event) => setSizesText(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            placeholder="S, M, L, XL"
            autoComplete="off"
            className="bg-background"
          />
          <p className="text-sm text-muted-foreground">
            Put a comma between sizes. Leave empty if this product has no sizes.
          </p>
          {guideSizes.length > 0 && sizes.join(", ") !== orderSizes(guideSizes).join(", ") && (
            <Button
              type="button"
              variant="link"
              className="h-auto self-start px-0 whitespace-normal"
              onClick={() => setSizesText(orderSizes(guideSizes).join(", "))}
            >
              Use the size guide&rsquo;s sizes: {orderSizes(guideSizes).join(", ")}
            </Button>
          )}
        </div>
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">2. Which colours?</legend>
          {colours.length === 0 ? (
            <p className="text-sm text-muted-foreground">No colours yet. Leave this if colour does not matter.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {colours.map((colour) => {
                const on = chosen.includes(colour.id);
                return (
                  <label
                    key={colour.id}
                    className={cn(
                      "flex h-10 cursor-pointer items-center gap-2 rounded-lg border bg-background px-2.5 text-sm transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50 md:h-8",
                      on && "border-primary",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setChosen(on ? chosen.filter((other) => other !== colour.id) : [...chosen, colour.id])
                      }
                      className="size-4 accent-primary"
                    />
                    <ColourSwatch hex={colour.hex} className="size-4" />
                    {colour.name}
                  </label>
                );
              })}
            </div>
          )}
          <Button type="button" variant="outline" className="self-start bg-background" onClick={() => setAdding(true)}>
            <PlusIcon aria-hidden />
            Add a colour
          </Button>
          <Dialog open={adding} onOpenChange={setAdding}>
            <DialogContent>
              {adding && (
                <ColourForm
                  colour={null}
                  onClose={(added) => {
                    setAdding(false);
                    if (added) setChosen((now) => [...now, added.id]);
                  }}
                />
              )}
            </DialogContent>
          </Dialog>
        </fieldset>
      </div>
      <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {tooMany ? `That makes ${result.length} items; a product can have at most ${MAX_VARIANTS}.` : `3. Press the button to list them: ${summary}.`}
        </p>
        {removed.length > 0 ? (
          <ConfirmButton
            type="button"
            variant="outline"
            disabled={tooMany}
            title={`Remove ${removed.length} ${removed.length === 1 ? "item" : "items"}?`}
            description={`${removed.map((row) => variantName(row, colours)).join(", ")} ${
              removed.length === 1 ? "is" : "are"
            } not in the new sizes and colours, so ${removed.length === 1 ? "it goes" : "they go"} with ${
              removed.length === 1 ? "its" : "their"
            } prices. Nothing is saved until you save the product.`}
            confirmLabel="Remove and create the list"
            onConfirm={make}
          >
            Create the list
          </ConfirmButton>
        ) : (
          <Button type="button" variant="outline" disabled={unchanged || tooMany} onClick={make}>
            Create the list
          </Button>
        )}
      </div>
    </fieldset>
  );
}

/** "Apply price to all" and a percentage discount, for every variant at once. */
function FillAll({ rows, onFill }: { rows: VariantRow[]; onFill: (rows: VariantRow[]) => void }) {
  const id = useId();
  const [price, setPrice] = useState("");
  const [sale, setSale] = useState("");
  const [percent, setPercent] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  useResetOnHide(() => setProblem(null));

  const applyPrices = () => {
    setProblem(null);
    try {
      const pricePaise = rupeesToPaise(price);
      const salePaise = rupeesToPaise(sale);
      if (pricePaise === null && salePaise === null) return setProblem("Enter a price or a sale price first.");
      if (pricePaise !== null && salePaise !== null && salePaise >= pricePaise) {
        return setProblem("The sale price must be lower than the price.");
      }
      onFill(
        rows.map((row) => ({
          ...row,
          ...(pricePaise === null ? {} : { price: paiseToRupees(pricePaise) }),
          ...(salePaise === null ? {} : { salePrice: paiseToRupees(salePaise) }),
        })),
      );
      setPrice("");
      setSale("");
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  const applyDiscount = () => {
    setProblem(null);
    const value = percent.trim().replace(/%$/, "");
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 99) {
      return setProblem("Enter a discount from 1 to 99 per cent.");
    }
    let skipped = 0;
    onFill(
      rows.map((row) => {
        let paise: number | null = null;
        try {
          paise = rupeesToPaise(row.price);
        } catch {
          // An unreadable price is reported beside its field.
        }
        if (paise === null || paise === 0) {
          skipped += 1;
          return row;
        }
        return { ...row, salePrice: paiseToRupees(discountedPaise(paise, Number(value))) };
      }),
    );
    if (skipped) setProblem(`${skipped} ${skipped === 1 ? "item has" : "items have"} no price, so no sale price was set.`);
    setPercent("");
  };

  const example = (() => {
    try {
      const paise = rupeesToPaise(rows.find((row) => row.price)?.price ?? "");
      const value = Number(percent.trim().replace(/%$/, ""));
      return paise && value >= 1 && value <= 99 ? `${formatRupees(paise)} becomes ${formatRupees(discountedPaise(paise, value))}` : null;
    } catch {
      return null;
    }
  })();

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Same price for every size and colour</legend>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-32 flex-col gap-1.5">
          <label htmlFor={`${id}-price`} className="text-sm text-muted-foreground">
            Price (₹)
          </label>
          <Input
            id={`${id}-price`}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), applyPrices())}
            inputMode="decimal"
            autoComplete="off"
            className="text-right tabular-nums"
          />
        </div>
        <div className="flex w-32 flex-col gap-1.5">
          <label htmlFor={`${id}-sale`} className="text-sm text-muted-foreground">
            Sale price (₹)
          </label>
          <Input
            id={`${id}-sale`}
            value={sale}
            onChange={(event) => setSale(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), applyPrices())}
            inputMode="decimal"
            autoComplete="off"
            className="text-right tabular-nums"
          />
        </div>
        <Button type="button" variant="outline" onClick={applyPrices}>
          Use for all
        </Button>
      </div>
      <MoreOptions label="Give a discount" hint="Take a percentage off every price">
        <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-24 flex-col gap-1.5">
          <label htmlFor={`${id}-percent`} className="text-sm text-muted-foreground">
            Discount (%)
          </label>
          <Input
            id={`${id}-percent`}
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), applyDiscount())}
            inputMode="numeric"
            autoComplete="off"
            className="text-right tabular-nums"
          />
        </div>
        <Button type="button" variant="outline" onClick={applyDiscount}>
          Set sale prices
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={rows.every((row) => row.salePrice === "")}
          onClick={() => onFill(rows.map((row) => ({ ...row, salePrice: "" })))}
        >
          Clear sale prices
        </Button>
        </div>
        {example && <p className="text-sm text-muted-foreground">For example, {example}.</p>}
      </MoreOptions>
      {problem && <FieldError>{problem}</FieldError>}
    </fieldset>
  );
}
