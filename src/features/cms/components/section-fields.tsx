"use client";

import {
  BookOpenCheckIcon,
  GiftIcon,
  LayoutGridIcon,
  MessageCircleIcon,
  PackageIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { Controller, useFieldArray, useFormContext, useWatch, type FieldError as FormError } from "react-hook-form";
import { TextField } from "@/components/forms/text-field";
import { MediaPicker } from "@/components/media-picker/media-picker";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FeatureIcon, HeroContent, Id } from "@/lib/types";
import { HEADLINE_STYLES, ICONS, MAX, type FormValues, type HeroValues, type SectionType } from "../section-values";
import { BannerImages } from "./banner-images";
import { CategoryPicker } from "./category-picker";
import { OrderButtons } from "./chosen-list";
import { LinkField } from "./link-field";
import { ProductPicker } from "./product-picker";

const ICON_PICTURES: Record<FeatureIcon, typeof SearchIcon> = {
  "layout-grid": LayoutGridIcon,
  search: SearchIcon,
  "book-open-check": BookOpenCheckIcon,
  gift: GiftIcon,
  package: PackageIcon,
  "message-circle": MessageCircleIcon,
};

/** A titled part of a long form, ruled off from the one above. */
function Part({ title, help, actions, children }: { title: string; help?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 border-t pt-6 first-of-type:border-t-0 first-of-type:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {help && <p className="text-sm text-muted-foreground">{help}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** A list field's own message (too many, the same one twice, or one the API refused). */
function ListError({ error }: { error?: FormError & { root?: FormError } }) {
  return <FieldError errors={[error?.root ?? (error?.message ? error : undefined)]} />;
}

function IdList({ name, children }: { name: string; children: (value: Id[], onChange: (value: Id[]) => void) => ReactNode }) {
  const { control } = useFormContext();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <div className="flex min-w-0 flex-col gap-2">
          {children(field.value, field.onChange)}
          <ListError error={fieldState.error} />
        </div>
      )}
    />
  );
}

type Fit = "cover" | "contain";

function FitSelect({ id, value, onChange }: { id: string; value: Fit; onChange: (value: Fit) => void }) {
  return (
    <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value as Fit)}>
      <option value="cover">Fill the frame</option>
      <option value="contain">Show the whole picture</option>
    </NativeSelect>
  );
}

type Slide = HeroContent["slides"][number];

function SlideSettings({ slide, error, onChange }: { slide: Slide; error?: FormError; onChange: (slide: Slide) => void }) {
  const id = useId();
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
      <Field>
        <FieldLabel htmlFor={`${id}-fit`} className="font-normal text-muted-foreground">
          Picture
        </FieldLabel>
        <FitSelect id={`${id}-fit`} value={slide.fit} onChange={(fit) => onChange({ ...slide, fit })} />
      </Field>
      <Field data-invalid={error !== undefined}>
        <FieldLabel htmlFor={`${id}-backdrop`} className="font-normal text-muted-foreground">
          Backdrop colour (optional)
        </FieldLabel>
        <span className="flex gap-2">
          <input
            type="color"
            aria-label="Pick the backdrop colour"
            value={/^#[0-9a-fA-F]{6}$/.test(slide.backdrop ?? "") ? slide.backdrop!.toLowerCase() : "#ffffff"}
            onChange={(event) => onChange({ ...slide, backdrop: event.target.value })}
            className="size-10 shrink-0 cursor-pointer rounded-lg border border-input bg-background p-1 md:size-8"
          />
          <Input
            id={`${id}-backdrop`}
            value={slide.backdrop ?? ""}
            placeholder="#d9cdb8"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={error !== undefined}
            onChange={(event) => onChange({ ...slide, backdrop: event.target.value || null })}
          />
        </span>
        <FieldError errors={[error]} />
      </Field>
    </div>
  );
}

function Slides() {
  const { control, formState } = useFormContext<HeroValues>();
  const errors = formState.errors.slides;
  return (
    <Controller
      name="slides"
      control={control}
      render={({ field }) => {
        const slides = field.value;
        return (
          <div className="flex min-w-0 flex-col gap-2">
            <ProductPicker
              value={slides.map((slide) => slide.productId)}
              max={MAX.slides}
              onChange={(ids) =>
                field.onChange(
                  ids.map(
                    (productId) =>
                      slides.find((slide) => slide.productId === productId) ?? { productId, fit: "cover", backdrop: null },
                  ),
                )
              }
              renderExtra={(productId, index) => (
                <SlideSettings
                  slide={slides[index]}
                  error={errors?.[index]?.backdrop}
                  onChange={(next) => field.onChange(slides.map((slide) => (slide.productId === productId ? next : slide)))}
                />
              )}
            />
            <ListError error={errors as FormError | undefined} />
          </div>
        );
      }}
    />
  );
}

function Hero() {
  const id = useId();
  const { control } = useFormContext<HeroValues>();
  const lines = useFieldArray({ control, name: "headline" });
  return (
    <>
      <Part title="Headline" help="Each line is shown on its own line, in the style you pick.">
        {lines.fields.map((line, index) => (
          <div key={line.id} className="grid min-w-0 grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_9rem_auto] sm:items-start">
            <TextField name={`headline.${index}.text`} label={`Line ${index + 1}`} className="col-span-2 sm:col-span-1" />
            <Controller
              name={`headline.${index}.style`}
              control={control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor={`${id}-${line.id}-style`}>Style</FieldLabel>
                  <NativeSelect {...field} id={`${id}-${line.id}-style`} aria-label={`Style of line ${index + 1}`}>
                    {HEADLINE_STYLES.map((style) => (
                      <option key={style.value} value={style.value}>
                        {style.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              )}
            />
            <div className="self-end sm:self-start sm:pt-7">
              <OrderButtons
                name={`line ${index + 1}`}
                index={index}
                count={lines.fields.length}
                onMove={(delta) => lines.move(index, index + delta)}
                onRemove={() => lines.remove(index)}
              />
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={lines.fields.length >= MAX.headline}
          onClick={() => lines.append({ text: "", style: "regular" })}
        >
          <PlusIcon aria-hidden />
          Add a line
        </Button>
        <TextField name="text" label="Text under the headline" rows={3} />
      </Part>
      <Part title="Buttons">
        <LinkField name="primary" legend="Main button" />
        <LinkField name="secondary" legend="Second button" />
      </Part>
      <Part title="Products in the carousel" help="Each product's main picture takes a turn, in this order.">
        <Slides />
        <TextField
          name="rotateSeconds"
          label="Seconds on each product"
          help="Between 2 and 15."
          inputMode="decimal"
          className="max-w-52"
        />
      </Part>
    </>
  );
}

function CategoryTiles() {
  return (
    <>
      <Part title="Words">
        <TextField name="heading" label="Heading" />
        <TextField name="text" label="Text" rows={3} />
      </Part>
      <Part title="Categories" help="One tile each, in this order. The picture comes from the category.">
        <IdList name="categoryIds">
          {(value, onChange) => <CategoryPicker value={value} onChange={onChange} max={MAX.categoryIds} />}
        </IdList>
      </Part>
    </>
  );
}

function ProductRow() {
  return (
    <>
      <Part title="Words">
        <TextField name="heading" label="Heading" />
      </Part>
      <Part title="Products">
        <IdList name="productIds">
          {(value, onChange) => <ProductPicker value={value} onChange={onChange} max={MAX.productIds} />}
        </IdList>
      </Part>
    </>
  );
}

function CollectionBanner() {
  return (
    <>
      <Part title="Words">
        <TextField name="sectionHeading" label="Heading above the panel" />
        <TextField name="heading" label="Panel heading" />
        <TextField name="text" label="Text" rows={3} />
      </Part>
      <Part title="Button">
        <LinkField name="button" legend="Panel button" />
      </Part>
      <Part title="Pictures" help={`Up to ${MAX.mediaIds}.`}>
        <IdList name="mediaIds">
          {(value, onChange) => <BannerImages value={value} onChange={onChange} max={MAX.mediaIds} />}
        </IdList>
      </Part>
    </>
  );
}

function PromoRows() {
  const id = useId();
  const { control } = useFormContext<FormValues["promo_rows"]>();
  const rows = useFieldArray({ control, name: "rows" });
  return (
    <>
      {rows.fields.map((row, index) => (
        <Part
          key={row.id}
          title={`Row ${index + 1}`}
          actions={
            <OrderButtons
              name={`row ${index + 1}`}
              index={index}
              count={rows.fields.length}
              onMove={(delta) => rows.move(index, index + delta)}
              onRemove={() => rows.remove(index)}
            />
          }
        >
          <TextField name={`rows.${index}.title`} label="Title" />
          <TextField name={`rows.${index}.text`} label="Text" rows={2} />
          <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
            <Controller
              name={`rows.${index}.mediaId`}
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <span className="text-sm font-medium">Picture</span>
                  <MediaPicker value={field.value ? [field.value] : []} onChange={(ids) => field.onChange(ids[0] ?? "")} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              name={`rows.${index}.fit`}
              control={control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor={`${id}-${row.id}-fit`}>How the picture sits</FieldLabel>
                  <FitSelect id={`${id}-${row.id}-fit`} value={field.value} onChange={field.onChange} />
                </Field>
              )}
            />
          </div>
          <LinkField name={`rows.${index}.link`} legend="Button" />
        </Part>
      ))}
      <div className="flex flex-col items-start gap-2">
        {rows.fields.length === 0 && (
          <p className="text-sm text-muted-foreground">No rows yet. A section with no rows is not shown.</p>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={rows.fields.length >= MAX.rows}
          onClick={() => rows.append({ title: "", text: "", mediaId: "", fit: "cover", link: { label: "", href: "" } })}
        >
          <PlusIcon aria-hidden />
          Add a row
        </Button>
      </div>
    </>
  );
}

function Teaser() {
  return (
    <Part title="Words" help="The finder's questions are fixed; only this invitation can be changed.">
      <TextField name="heading" label="Heading" />
      <TextField name="text" label="Text" rows={3} />
    </Part>
  );
}

function PointIcon({ index }: { index: number }) {
  const id = useId();
  const { control } = useFormContext<FormValues["feature_points"]>();
  const icon = useWatch({ control, name: `points.${index}.icon` });
  const Picture = ICON_PICTURES[icon];
  return (
    <Controller
      name={`points.${index}.icon`}
      control={control}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={id}>Icon</FieldLabel>
          <span className="flex items-center gap-2">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted md:size-8">
              {Picture && <Picture className="size-4" aria-hidden />}
            </span>
            <NativeSelect {...field} id={id} className="flex-1">
              {ICONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </span>
        </Field>
      )}
    />
  );
}

function FeaturePoints() {
  const { control } = useFormContext<FormValues["feature_points"]>();
  const points = useFieldArray({ control, name: "points" });
  return (
    <>
      <Part title="Words">
        <TextField name="heading" label="Heading" />
      </Part>
      {points.fields.map((point, index) => (
        <Part
          key={point.id}
          title={`Point ${index + 1}`}
          actions={
            <OrderButtons
              name={`point ${index + 1}`}
              index={index}
              count={points.fields.length}
              onMove={(delta) => points.move(index, index + delta)}
              onRemove={() => points.remove(index)}
            />
          }
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_16rem] sm:items-start">
            <TextField name={`points.${index}.title`} label="Title" />
            <PointIcon index={index} />
          </div>
          <TextField name={`points.${index}.text`} label="Text" rows={2} />
        </Part>
      ))}
      <div className="flex flex-col items-start gap-2">
        {points.fields.length === 0 && (
          <p className="text-sm text-muted-foreground">No points yet. A section with no points is not shown.</p>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={points.fields.length >= MAX.points}
          onClick={() => points.append({ icon: "layout-grid", title: "", text: "" })}
        >
          <PlusIcon aria-hidden />
          Add a point
        </Button>
      </div>
    </>
  );
}

/** The editor of each section type. They read the surrounding FormProvider. */
export const SECTION_FIELDS: Record<SectionType, () => ReactNode> = {
  hero: Hero,
  category_tiles: CategoryTiles,
  product_row: ProductRow,
  collection_banner: CollectionBanner,
  promo_rows: PromoRows,
  recommend_teaser: Teaser,
  feature_points: FeaturePoints,
};
