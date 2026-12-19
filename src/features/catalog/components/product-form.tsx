"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, TriangleAlertIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch, type Resolver, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { MoreOptions } from "@/components/forms/more-options";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { GuardedLink, useLeaveGuard, useUnsavedChanges } from "@/components/layout/leave-guard";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { applyFieldErrors, errorCode, errorMessage, type FieldErrorTarget } from "@/lib/errors";
import type { Category, Colour, Product, ProductInput } from "@/lib/types";
import { useGetCategoriesQuery, useGetColoursQuery } from "../api";
import { isDuplicate } from "../duplicate";
import { useCreateProductMutation, useUpdateProductMutation } from "../product-api";
import {
  AUDIENCES,
  NEEDS,
  PURPOSES,
  newProductValues,
  productInput,
  productSchema,
  rebaseValues,
  toValues,
  type MergeConflict,
  type ProductValues,
  type VariantRow,
} from "../product-values";
import { ChoiceGroup, TagsInput } from "./product-fields";
import { ProductImages } from "./product-images";
import { StockTracking, useFetchLatestProduct } from "./stock-tracking";
import { VariantGrid } from "./variant-grid";

const resolver = zodResolver(productSchema) as unknown as Resolver<ProductValues>;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** What a save would write: two copies that agree on this differ only in version, tracking or stock. */
const content = (product: Product) => productInput(toValues(product));

/** The API names prices in paise; the form holds them as rupee text under other names. */
function formPath(path: string): string {
  return path
    .replace(/^(variants\.\d+)\.pricePaise$/, "$1.price")
    .replace(/^(variants\.\d+)\.salePricePaise$/, "$1.salePrice")
    .replace(/^images\.\d+(\..*)?$/, "images")
    .replace(/^tags\.\d+$/, "tags");
}

const FIELD_LABELS: Record<string, string> = {
  title: "Product name",
  slug: "Link on website",
  description: "Description",
  categoryId: "Category",
  active: "Show on website",
  featured: "Show first",
  tags: "Tags",
  needs: "What it is",
  audiences: "Who it is for",
  purposes: "What it is used for",
  images: "Pictures",
  size: "size",
  colourId: "colour",
  price: "price",
  salePrice: "sale price",
  lowStockThreshold: "warn at",
};

/** The same decision reported twice (two merges in a row) is listed once. */
const noteKey = (note: MergeConflict) =>
  JSON.stringify([note.kind, "field" in note ? note.field : null, "row" in note ? note.row.key : null, "mine" in note ? note.mine : null, "theirs" in note ? note.theirs : null]);

/** One line for the admin about something a merge decided. */
export function describeConflict(note: MergeConflict, categories: Category[], colours: Colour[]): string {
  const colourName = (id: unknown) => colours.find((colour) => colour.id === id)?.name;
  const rowName = (row: VariantRow) => [row.size?.trim() || null, colourName(row.colourId)].filter(Boolean).join(" · ") || "The item with no size or colour";
  const show = (field: string, value: unknown): string => {
    if (field === "categoryId") return categories.find((category) => category.id === value)?.name ?? "another category";
    if (field === "colourId") return colourName(value) ?? "no colour";
    if (field === "images") return `${(value as unknown[]).length} pictures`;
    if (field === "price" || field === "salePrice") return value ? `₹${String(value)}` : "blank";
    if (typeof value === "boolean") return value ? "on" : "off";
    if (Array.isArray(value)) return value.length ? value.join(", ") : "none";
    const text = String(value ?? "");
    if (text === "") return "blank";
    return `“${text.length > 60 ? `${text.slice(0, 60)}…` : text}”`;
  };
  switch (note.kind) {
    case "both":
      return `${FIELD_LABELS[note.field]}: yours ${show(note.field, note.mine)}, theirs ${show(note.field, note.theirs)}. Yours is kept.`;
    case "bothVariant":
      return `${rowName(note.row)}, ${FIELD_LABELS[note.field]}: yours ${show(note.field, note.mine)}, theirs ${show(note.field, note.theirs)}. Yours is kept.`;
    case "deletedElsewhere":
      return `${rowName(note.row)} was deleted elsewhere, so your changes to it were dropped.`;
    case "removedHere":
      return `${rowName(note.row)}, which you removed, was changed elsewhere. It stays removed: saving deletes it.`;
    case "locked":
      return note.restored
        ? `${rowName(note.row)} now has stock history, so it cannot be removed and was put back.`
        : `${rowName(note.row)} now has stock history, so its size and colour were put back.`;
  }
}

const isUnauthenticated = (error: unknown) => (error as { status?: unknown } | null)?.status === 401;

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 border-t pt-6 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Watches the variants itself, so only this part redraws when they change. */
function StockSection({
  form,
  base,
  saved,
  onChanged,
}: {
  form: UseFormReturn<ProductValues>;
  base: Product;
  saved: Product;
  onChanged: (latest: Product) => void;
}) {
  const rows = useWatch({ control: form.control, name: "variants" });
  const unsavedVariants =
    rows.some((row) => row.id === null) || base.variants.some((variant) => !rows.some((row) => row.id === variant.id));
  return <StockTracking product={saved} unsavedVariants={unsavedVariants} onChanged={onChanged} />;
}

/**
 * A new product, or the one given (read fresh when the screen opened).
 *
 * The form remembers the copy it was made from (`base`). Newer copies of the product (the list's
 * switch, the inventory screen, another tab) replace an untouched form at once; with typing in it,
 * a warning offers to bring the newer copy in under what was typed. A save made from an older copy
 * is refused by the API (409) and handled the same way, so nothing typed is ever dropped silently.
 *
 * While saving, the fields are disabled. A save that finishes after the admin has moved on updates
 * only this form (its own product) and never navigates.
 */
export function ProductForm({ product }: { product?: Product }) {
  const id = useId();
  const router = useRouter();
  const { requestLeave } = useLeaveGuard();
  const categories = useGetCategoriesQuery();
  const colours = useGetColoursQuery();
  const [create] = useCreateProductMutation();
  const [update] = useUpdateProductMutation();
  const fetchLatest = useFetchLatestProduct();
  const [base, setBase] = useState(product);
  const [formError, setFormError] = useState<string | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const form = useForm<ProductValues>({
    resolver,
    defaultValues: product ? toValues(product) : newProductValues(),
  });
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedChanges(isDirty);

  // True while this form is on screen: a late save must not move the admin from where they are now.
  const shown = useRef(false);
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  /** What the last merge could not settle on its own: listed until the next save or discard. */
  const [mergeNotes, setMergeNotes] = useState<MergeConflict[]>([]);

  /** The newer copy, with what was typed here on top; anything to check is listed. */
  const rebaseOnto = (latest: Product) => {
    const merged = base
      ? rebaseValues(toValues(base), form.getValues(), toValues(latest))
      : { values: toValues(latest), conflicts: [] };
    form.reset(toValues(latest));
    form.reset(merged.values, { keepDefaultValues: true });
    setBase(latest);
    // Added to, never replaced: a later quiet merge must not hide what an earlier one reported.
    // Only a save or a discard clears the list.
    setMergeNotes((notes) => {
      const seen = new Set(notes.map(noteKey));
      return [...notes, ...merged.conflicts.filter((note) => !seen.has(noteKey(note)))];
    });
  };

  /**
   * After starting or stopping stock counting here. If the product's content also changed elsewhere,
   * the form keeps its copy and the warning asks; otherwise the new version is taken quietly.
   */
  const trackingChanged = (latest: Product) => {
    if (base && same(content(latest), content(base))) rebaseOnto(latest);
  };

  useEffect(() => {
    // An older copy (a read that started before a save or a tracking change) is ignored.
    if (!product || !base || product === base || product.version < base.version || isSubmitting) return;
    // Nothing typed, or nothing the form holds has changed (tracking, stock, history): take it quietly.
    // The form's values live in React Hook Form's store, so they and `base` are moved on together here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!isDirty || same(content(product), content(base))) rebaseOnto(product);
    // Otherwise the warning below asks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, base, isDirty, isSubmitting]);

  const stale = product !== undefined && base !== undefined && product.version > base.version;
  /** The newest saved copy known here. */
  const saved = product && base && product.version > base.version ? product : base;

  // Only what the layout needs, so typing in one field does not redraw the whole form.
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const category = categories.data?.find((item) => item.id === categoryId);
  const guideSizes = category?.sizeGuide?.rows.map((row) => row[0]?.trim() ?? "").filter(Boolean) ?? [];

  const showAlerts = () =>
    requestAnimationFrame(() => alertRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  const showFailure = (message: string | null) => {
    setFormError(message);
    if (message) showAlerts();
  };
  // Notes from a merge can land below the fold too.
  useEffect(() => {
    if (mergeNotes.length) showAlerts();
  }, [mergeNotes]);
  // The warning about a newer copy can arrive after a failed save, below the fold: bring it into view.
  useEffect(() => {
    if (stale && isDirty) showAlerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stale]);

  const failed = async (error: unknown, input: ProductInput) => {
    if (isUnauthenticated(error)) {
      return showFailure("You were logged out, so nothing was saved. Log in again, then press Save product again.");
    }
    const code = errorCode(error);
    const slugChanged = input.slug !== undefined && input.slug !== base?.slug;
    if (code === "CONFLICT" && isDuplicate(error) && slugChanged) {
      form.setError("slug", { type: "server", message: "Another product already uses this link." });
      return showFailure(null);
    }
    if (base && (code === "CONFLICT" || code === "IN_USE")) {
      showFailure(code === "IN_USE" ? errorMessage(error) : null);
      try {
        // A newer version shows the warning; the same one brings in fresh stock history quietly.
        const latest = await fetchLatest(base.id);
        if (code === "CONFLICT" && latest.version === base.version) showFailure(errorMessage(error));
      } catch {
        showFailure(errorMessage(error));
      }
      return;
    }
    if (base && code === "NOT_FOUND") {
      return showFailure("This product has been deleted elsewhere, so it cannot be saved.");
    }
    const target: FieldErrorTarget = {
      setError: (name: string, message) => form.setError(formPath(name) as never, message),
      getValues: (name: string) => form.getValues(formPath(name) as never),
    };
    showFailure(applyFieldErrors(target, error));
  };

  const save = async (submitted: ProductValues) => {
      setFormError(null);
      const input = productInput(submitted);
      try {
        if (base) {
          const saved = await update({ id: base.id, input: { ...input, version: base.version } }).unwrap();
          setBase(saved);
          form.reset(toValues(saved));
          setMergeNotes([]);
          toast(`${saved.title} saved`);
        } else {
          const saved = await create(input).unwrap();
          // This screen may be kept alive: leave nothing behind for the next new product.
          form.reset(newProductValues());
          if (shown.current) {
            toast("Product saved");
            router.replace(`/products/${saved.id}`);
          } else {
            toast(`${saved.title} saved`, {
              action: { label: "Open", onClick: () => requestLeave(() => router.push(`/products/${saved.id}`)) },
            });
          }
        }
      } catch (error) {
        await failed(error, input);
      }
  };

  const textField = (name: "title" | "slug", label: string, help?: string) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
          <Input
            {...field}
            id={`${id}-${name}`}
            autoComplete="off"
            autoCapitalize={name === "slug" ? "none" : undefined}
            spellCheck={name === "slug" ? false : undefined}
            aria-invalid={fieldState.invalid}
          />
          {help && <FieldDescription>{help}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );

  const saving = isSubmitting;

  return (
    <form
      // Built when submitted, not while rendering.
      onSubmit={(event) =>
        void form.handleSubmit(save, () => showFailure("Some fields need attention. They are marked below."))(event)
      }
      noValidate className="flex max-w-5xl min-w-0 flex-col gap-6">
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-6">
        <legend className="sr-only">Product</legend>
        <Section title="Details">
          <div className="grid gap-4 md:grid-cols-[2fr_1fr] md:items-start">
            {textField("title", "Product name")}
            <Controller
              name="categoryId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${id}-category`}>Category</FieldLabel>
                  <NativeSelect {...field} id={`${id}-category`} aria-invalid={fieldState.invalid}>
                    <option value="" disabled>
                      {categories.isLoading ? "Loading…" : "Choose a category"}
                    </option>
                    {categories.data?.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                        {item.active ? "" : " (hidden)"}
                      </option>
                    ))}
                  </NativeSelect>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </div>
          <Controller
            name="description"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${id}-description`}>Description</FieldLabel>
                <Textarea {...field} id={`${id}-description`} rows={5} aria-invalid={fieldState.invalid} />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="active"
            control={form.control}
            render={({ field }) => (
              <Field orientation="horizontal" className="w-auto items-center gap-3">
                <Switch ref={field.ref} id={`${id}-active`} checked={field.value} onCheckedChange={field.onChange} />
                <FieldLabel htmlFor={`${id}-active`} className="font-normal">
                  Show on my website
                </FieldLabel>
              </Field>
            )}
          />
        </Section>

        <Section
          title="Photos"
          description="The first is the main photo. Choose a colour for a photo to show it when a customer picks that colour."
        >
          <Controller
            name="images"
            control={form.control}
            render={({ field, fieldState }) => (
              <>
                <ProductImages
                  value={field.value}
                  onChange={field.onChange}
                  colours={colours.data ?? []}
                  defaultDisplay={category?.imageDisplay ?? "photo"}
                />
                <FieldError errors={[fieldState.error]} />
              </>
            )}
          />
        </Section>

        <Section
          title="Sizes, colours and prices"
          description="No sizes or colours? Just type the price. Prices are in rupees."
        >
          <VariantGrid
            form={form}
            colours={colours.data ?? []}
            trackStock={base?.trackStock ?? false}
            guideSizes={guideSizes}
          />
        </Section>

        <Section title="Stock">
          {base ? (
            <StockSection form={form} base={base} saved={saved ?? base} onChanged={trackingChanged} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Save the product first. Then you can start counting how many you have.
            </p>
          )}
        </Section>

        <MoreOptions
          hint="Search words, link and suggestions. You can leave all of these as they are."
          attention={Boolean(form.formState.errors.slug || form.formState.errors.tags)}
        >
          <Controller
            name="featured"
            control={form.control}
            render={({ field }) => (
              <Field orientation="horizontal" className="w-auto items-center gap-3">
                <Switch ref={field.ref} id={`${id}-featured`} checked={field.value} onCheckedChange={field.onChange} />
                <FieldLabel htmlFor={`${id}-featured`} className="font-normal">
                  Show this first on the website
                </FieldLabel>
              </Field>
            )}
          />
          {textField(
            "slug",
            "Link on website",
            base
              ? "The end of this product's link. Changing it breaks links people have saved; leave it empty to keep it."
              : "The end of this product's link. Leave it empty to make it from the title.",
          )}
          <Controller
            name="tags"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${id}-tags`}>Search words</FieldLabel>
                <TagsInput
                  id={`${id}-tags`}
                  value={field.value}
                  onChange={field.onChange}
                  inputRef={field.ref}
                  invalid={fieldState.invalid}
                  describedBy={`${id}-tags-help`}
                />
                <FieldDescription id={`${id}-tags-help`}>Words customers might search for. Press Enter after each one.</FieldDescription>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <div className="grid gap-5 lg:grid-cols-3">
            <Controller
              name="needs"
              control={form.control}
              render={({ field }) => (
                <ChoiceGroup legend="What it is" options={NEEDS} value={field.value} onChange={field.onChange} />
              )}
            />
            <Controller
              name="audiences"
              control={form.control}
              render={({ field }) => (
                <ChoiceGroup legend="Who it is for" options={AUDIENCES} value={field.value} onChange={field.onChange} />
              )}
            />
            <Controller
              name="purposes"
              control={form.control}
              render={({ field }) => (
                <ChoiceGroup legend="What it is used for" options={PURPOSES} value={field.value} onChange={field.onChange} />
              )}
            />
          </div>
        </MoreOptions>
      </fieldset>

      <div ref={alertRef} className="flex scroll-mb-24 flex-col gap-3 empty:hidden">
        {stale && product && (
          <FormAlert tone="warning">
            <div className="flex flex-col gap-3">
              <p>
                This product was changed somewhere else after you opened it (in another tab, the product list or the
                Stock screen). Your changes here are not saved yet. Bring in the newer copy to keep your changes on
                top of it, then save.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="button" variant="outline" className="text-foreground" onClick={() => rebaseOnto(product)}>
                  Bring in the newer copy
                </Button>
                <ConfirmButton
                  type="button"
                  variant="ghost"
                  className="text-foreground"
                  title="Discard your changes?"
                  description="The form is filled again from the newer copy. What you typed since you last saved is lost."
                  confirmLabel="Discard my changes"
                  onConfirm={() => {
                    form.reset(toValues(product));
                    setBase(product);
                    setFormError(null);
                    setMergeNotes([]);
                  }}
                >
                  Discard my changes
                </ConfirmButton>
              </div>
            </div>
          </FormAlert>
        )}
        {mergeNotes.length > 0 && (
          <FormAlert tone="warning">
            <div className="flex flex-col gap-2">
              <p>The newer copy is in, with your changes on top. Check these before saving:</p>
              <ul className="ml-4 flex list-disc flex-col gap-1">
                {mergeNotes.map((note, index) => (
                  <li key={index}>{describeConflict(note, categories.data ?? [], colours.data ?? [])}</li>
                ))}
              </ul>
            </div>
          </FormAlert>
        )}
        {formError && <FormAlert>{formError}</FormAlert>}
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:-mx-6 md:px-6">
        <p className="flex items-center gap-2 text-sm text-warning empty:hidden sm:min-h-5 sm:empty:flex" aria-live="polite">
          {isDirty && (
            <>
              <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
              Unsaved changes
            </>
          )}
        </p>
        {/* Side by side on phones too, so the bar stays one row of buttons high. */}
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button asChild variant="outline">
            <GuardedLink href="/products">Cancel</GuardedLink>
          </Button>
          <Button type="submit" disabled={saving} aria-busy={saving}>
            {saving && <Loader2Icon className="animate-spin" aria-hidden />}
            Save product
          </Button>
        </div>
      </div>
    </form>
  );
}
