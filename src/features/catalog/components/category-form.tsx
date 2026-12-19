"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert } from "@/components/forms/form-alert";
import { MoreOptions } from "@/components/forms/more-options";
import { useUnsavedChanges } from "@/components/layout/leave-guard";
import { SizeGuideEditor } from "@/components/forms/size-guide-editor";
import { MediaPicker } from "@/components/media-picker/media-picker";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useGetMediaQuery } from "@/features/media/api";
import { applyFieldErrors } from "@/lib/errors";
import { sizeGuideError } from "@/lib/size-guide";
import type { Category, Id } from "@/lib/types";
import { useCreateCategoryMutation, useUpdateCategoryMutation } from "../api";
import { categoryChanges, categoryInput, emptyCategory, toValues, type CategoryValues } from "../category-values";
import { isDuplicate } from "../duplicate";
import { ImageDisplayField } from "./image-display-field";

const schema = z.object({
  name: z.string().trim().min(1, "Enter the name").max(200, "Use at most 200 characters"),
  // Left empty, the name is used.
  shortName: z.string().trim().max(100, "Use at most 100 characters"),
  slug: z
    .string()
    .trim()
    .max(100, "Use at most 100 characters")
    .refine(
      (slug) => slug === "" || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug),
      "Use lower-case letters, digits and single hyphens",
    ),
  description: z.string().max(20_000, "Use at most 20,000 characters"),
  imageId: z.string().nullable(),
  imageDisplay: z.enum(["cover", "photo"]),
  active: z.boolean(),
  sizeGuide: z
    .object({ columns: z.array(z.string()), rows: z.array(z.array(z.string())) })
    .nullable()
    .superRefine((guide, context) => {
      const message = sizeGuideError(guide);
      if (message) context.addIssue({ code: "custom", message });
    }),
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 border-t pt-5 first:border-t-0 first:pt-0">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** A new category, or the one given. */
export function CategoryForm({ category }: { category?: Category }) {
  const id = useId();
  const router = useRouter();
  const [create, creating] = useCreateCategoryMutation();
  const [update, updating] = useUpdateCategoryMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CategoryValues>({
    resolver: zodResolver(schema),
    defaultValues: category ? toValues(category) : emptyCategory,
  });
  const { isDirty, errors } = form.formState;
  const saving = creating.isLoading || updating.isLoading;
  useUnsavedChanges(isDirty);

  // Newer data from the server replaces an untouched form, never one with typing in it.
  useEffect(() => {
    if (category && !isDirty) form.reset(toValues(category));
    // Not when isDirty changes: undoing an edit by hand must not reload the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, form]);

  const imageId = useWatch({ control: form.control, name: "imageId" });
  const media = useGetMediaQuery(undefined, { skip: imageId === null });
  const picture = media.data?.find((item) => item.id === imageId);

  const submit = form.handleSubmit(async (typed) => {
    setFormError(null);
    const values = { ...typed, shortName: typed.shortName.trim() || typed.name.trim().slice(0, 100) };
    try {
      if (category) {
        const changes = categoryChanges(form.formState.defaultValues as CategoryValues, values);
        if (Object.keys(changes).length > 0) {
          await update({ id: category.id, changes }).unwrap();
          toast("Category saved");
        }
        form.reset(values);
      } else {
        await create(categoryInput(values)).unwrap();
        toast("Category saved");
        // This screen may be kept alive: leave nothing behind for the next new category.
        form.reset(emptyCategory);
      }
      router.replace("/categories");
    } catch (error) {
      // The only unique thing about a category is its web address.
      if (isDuplicate(error)) {
        form.setError("slug", { type: "server", message: "Another category already uses this link." });
      } else {
        setFormError(applyFieldErrors(form, error));
      }
    }
  });

  const text = (name: "name" | "shortName" | "slug", label: string, help?: string) => (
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

  // A message from the server about one cell arrives deeper than the guide itself.
  const guideError = errors.sizeGuide && (errors.sizeGuide.message ?? "Check the size guide.");

  return (
    <form onSubmit={submit} noValidate className="flex max-w-3xl min-w-0 flex-col gap-6">
      <Section title="Details">
        <FieldGroup className="gap-4">
          {text("name", "Category name")}
          <Controller
            name="description"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${id}-description`}>Description</FieldLabel>
                <Textarea {...field} id={`${id}-description`} rows={3} aria-invalid={fieldState.invalid} />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="active"
            control={form.control}
            render={({ field }) => (
              <Field orientation="horizontal" className="items-center gap-3">
                <Switch id={`${id}-active`} checked={field.value} onCheckedChange={field.onChange} />
                <FieldLabel htmlFor={`${id}-active`}>Show on my website</FieldLabel>
              </Field>
            )}
          />
        </FieldGroup>
      </Section>

      <Section title="Photo">
        <Controller
          name="imageId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <MediaPicker
                value={field.value ? [field.value] : []}
                onChange={(ids: Id[]) => field.onChange(ids[0] ?? null)}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          name="imageDisplay"
          control={form.control}
          render={({ field }) => <ImageDisplayField value={field.value} onChange={field.onChange} picture={picture} />}
        />
      </Section>

      <MoreOptions
        hint="Size chart, short name and link. You can leave these as they are."
        attention={Boolean(errors.shortName || errors.slug || errors.sizeGuide)}
      >
        {text("shortName", "Short name", "For menus. Leave empty to use the category name.")}
        {text(
          "slug",
          "Link on website",
          category
            ? "The end of this category's link. Changing it breaks links people have saved."
            : "The end of this category's link. Leave empty to make it from the name.",
        )}
        <h3 className="text-sm font-semibold">Size chart</h3>
        <p className="-mt-2 text-sm text-muted-foreground">
          Shown on the products in this category. Leave it out if sizes do not apply.
        </p>
        <Controller
          name="sizeGuide"
          control={form.control}
          render={({ field }) => <SizeGuideEditor value={field.value} onChange={field.onChange} />}
        />
        <FieldError>{guideError}</FieldError>
      </MoreOptions>

      {formError && <FormAlert>{formError}</FormAlert>}
      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <Button asChild variant="outline">
          <Link href="/categories" onClick={() => form.reset()}>
            Cancel
          </Link>
        </Button>
        <Button type="submit" disabled={saving} aria-busy={saving}>
          {saving && <Loader2Icon className="animate-spin" aria-hidden />}
          Save category
        </Button>
      </div>
    </form>
  );
}
