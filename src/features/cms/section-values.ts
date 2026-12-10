import { z } from "zod";
import type { FeatureIcon, HeroContent, Id, SectionContent } from "@/lib/types";
import { hrefError } from "./link";

export type SectionType = SectionContent["type"];
export type ContentOf<T extends SectionType> = Extract<SectionContent, { type: T }>["content"];

export const SECTION_TYPES: { type: SectionType; label: string; about: string }[] = [
  { type: "hero", label: "Hero carousel", about: "The large opening panel: a headline, two buttons and turning product pictures." },
  { type: "category_tiles", label: "Category tiles", about: "A tile for each category you choose." },
  { type: "product_row", label: "Product row", about: "A heading with the products you choose." },
  { type: "collection_banner", label: "Collection banner", about: "A panel with words, a button and up to five pictures." },
  { type: "promo_rows", label: "Promo rows", about: "Rows with one picture, a few words and a button each." },
  { type: "recommend_teaser", label: "Recommendation teaser", about: "An invitation to the three-question product finder." },
  { type: "feature_points", label: "Feature points", about: "Short points, each with an icon." },
];

export const sectionLabel = (type: SectionType) => SECTION_TYPES.find((item) => item.type === type)!.label;
export const isSectionType = (value: string): value is SectionType => SECTION_TYPES.some((item) => item.type === value);

export const MAX = {
  headline: 6,
  slides: 20,
  categoryIds: 20,
  productIds: 50,
  mediaIds: 5,
  rows: 20,
  points: 12,
} as const;

export const HEADLINE_STYLES = [
  { value: "strong", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "regular", label: "Regular" },
] as const;

export const ICONS: { value: FeatureIcon; label: string }[] = [
  { value: "layout-grid", label: "Grid" },
  { value: "search", label: "Magnifying glass" },
  { value: "book-open-check", label: "Open book" },
  { value: "gift", label: "Gift" },
  { value: "package", label: "Parcel" },
  { value: "message-circle", label: "Speech bubble" },
];

/** The hero's turn is typed in seconds; everything else is held as the API holds it. */
export type HeroValues = Omit<HeroContent, "rotateMs"> & { rotateSeconds: string };
export type FormValues = { [T in SectionType]: T extends "hero" ? HeroValues : ContentOf<T> };

const emptyLink = () => ({ label: "", href: "" });

/** A new section: empty. No wording is written for the owner. */
export function sectionDefaults<T extends SectionType>(type: T): ContentOf<T> {
  const defaults: { [K in SectionType]: () => ContentOf<K> } = {
    hero: () => ({
      headline: [{ text: "", style: "strong" }],
      text: "",
      primary: emptyLink(),
      secondary: emptyLink(),
      rotateMs: 3000,
      slides: [],
    }),
    category_tiles: () => ({ heading: "", text: "", categoryIds: [] }),
    product_row: () => ({ heading: "", productIds: [] }),
    collection_banner: () => ({ sectionHeading: "", heading: "", text: "", button: emptyLink(), mediaIds: [] }),
    promo_rows: () => ({ rows: [] }),
    recommend_teaser: () => ({ heading: "", text: "" }),
    feature_points: () => ({ heading: "", points: [] }),
  };
  return defaults[type]() as ContentOf<T>;
}

export function toForm<T extends SectionType>(type: T, content: ContentOf<T>): FormValues[T] {
  if (type !== "hero") return structuredClone(content) as FormValues[T];
  const { rotateMs, ...rest } = structuredClone(content) as HeroContent;
  return { ...rest, rotateSeconds: String(rotateMs / 1000) } as FormValues[T];
}

/** `values` as the schema returned them. */
export function toContent<T extends SectionType>(type: T, values: FormValues[T]): ContentOf<T> {
  if (type !== "hero") return values as ContentOf<T>;
  const { rotateSeconds, ...rest } = values as HeroValues;
  return { ...rest, rotateMs: Math.round(Number(rotateSeconds) * 1000) } as ContentOf<T>;
}

const required = (max: number) => z.string().trim().min(1, "Required").max(max, `At most ${max} characters`);
const heading = required(200);
const body = z.string().max(2000, "At most 2000 characters");
const fit = z.enum(["cover", "contain"]);
const link = z.object({
  label: required(100),
  href: z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      const message = hrefError(value);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
});

const unique = (ids: string[]) => new Set(ids).size === ids.length;
const idList = (max: number, noun: string) =>
  z
    .array(z.string())
    .max(max, `At most ${max}`)
    .refine(unique, `The same ${noun} is listed twice`);

const rotateSeconds = z
  .string()
  .trim()
  .refine((value) => value !== "" && Number(value) >= 2 && Number(value) <= 15, "Between 2 and 15 seconds");

const backdrop = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #d9cdb8")
  .transform((value) => value.toLowerCase())
  .nullable();

export const sectionSchemas = {
  hero: z.object({
    headline: z.array(z.object({ text: required(200), style: z.enum(["strong", "italic", "regular"]) })).max(MAX.headline),
    text: body,
    primary: link,
    secondary: link,
    rotateSeconds,
    slides: z
      .array(z.object({ productId: z.string(), fit, backdrop }))
      .max(MAX.slides, `At most ${MAX.slides}`)
      .refine((slides) => unique(slides.map((slide) => slide.productId)), "The same product is listed twice"),
  }),
  category_tiles: z.object({ heading, text: body, categoryIds: idList(MAX.categoryIds, "category") }),
  product_row: z.object({ heading, productIds: idList(MAX.productIds, "product") }),
  collection_banner: z.object({
    sectionHeading: heading,
    heading,
    text: body,
    button: link,
    mediaIds: idList(MAX.mediaIds, "image"),
  }),
  promo_rows: z.object({
    rows: z
      .array(z.object({ title: required(200), text: body, mediaId: z.string().min(1, "Choose an image"), fit, link }))
      .max(MAX.rows)
      .superRefine((rows, ctx) => {
        rows.forEach((row, index) => {
          if (row.mediaId && rows.findIndex((other) => other.mediaId === row.mediaId) !== index) {
            ctx.addIssue({ code: "custom", path: [index, "mediaId"], message: "Another row already uses this image" });
          }
        });
      }),
  }),
  recommend_teaser: z.object({ heading, text: body }),
  feature_points: z.object({
    heading,
    points: z
      .array(
        z.object({
          icon: z.enum(["layout-grid", "search", "book-open-check", "gift", "package", "message-circle"]),
          title: required(200),
          text: body,
        }),
      )
      .max(MAX.points),
  }),
};

export type References = { products: Id[]; categories: Id[]; media: Id[] };

/** The records the content names; section content is not checked by the database. */
export function referencedIds<T extends SectionType>(type: T, values: FormValues[T] | ContentOf<T>): References {
  const found: References = { products: [], categories: [], media: [] };
  const section = { type, content: values } as SectionContent;
  if (section.type === "hero") found.products = section.content.slides.map((slide) => slide.productId);
  if (section.type === "product_row") found.products = section.content.productIds;
  if (section.type === "category_tiles") found.categories = section.content.categoryIds;
  if (section.type === "collection_banner") found.media = section.content.mediaIds;
  if (section.type === "promo_rows") found.media = section.content.rows.map((row) => row.mediaId).filter(Boolean);
  return found;
}

export type Known = { products: Set<Id>; categories: Set<Id>; media: Set<Id> };

const removed = (count: number, one: string, many: string) =>
  count === 0 ? [] : [`${count} deleted ${count === 1 ? `${one} was` : `${many} were`} removed.`];

/**
 * The content without ids that no longer exist (`known` holds those that do), and a sentence for
 * each thing that was taken out. A promo row keeps its words and asks for another image.
 */
export function dropMissing<T extends SectionType>(
  type: T,
  values: FormValues[T],
  known: Known,
): { values: FormValues[T]; notes: string[] } {
  const section = { type, content: values } as unknown as
    | Exclude<SectionContent, { type: "hero" }>
    | { type: "hero"; content: HeroValues };
  const done = (content: unknown, notes: string[]) => ({ values: content as FormValues[T], notes });

  switch (section.type) {
    case "hero": {
      const slides = section.content.slides.filter((slide) => known.products.has(slide.productId));
      return done({ ...section.content, slides }, removed(section.content.slides.length - slides.length, "product", "products"));
    }
    case "product_row": {
      const productIds = section.content.productIds.filter((id) => known.products.has(id));
      return done({ ...section.content, productIds }, removed(section.content.productIds.length - productIds.length, "product", "products"));
    }
    case "category_tiles": {
      const categoryIds = section.content.categoryIds.filter((id) => known.categories.has(id));
      return done({ ...section.content, categoryIds }, removed(section.content.categoryIds.length - categoryIds.length, "category", "categories"));
    }
    case "collection_banner": {
      const mediaIds = section.content.mediaIds.filter((id) => known.media.has(id));
      return done({ ...section.content, mediaIds }, removed(section.content.mediaIds.length - mediaIds.length, "image", "images"));
    }
    case "promo_rows": {
      const notes: string[] = [];
      const rows = section.content.rows.map((row, index) => {
        if (!row.mediaId || known.media.has(row.mediaId)) return row;
        notes.push(`The image of row ${index + 1} was deleted. Choose another.`);
        return { ...row, mediaId: "" };
      });
      return done({ rows }, notes);
    }
    default:
      return done(values, []);
  }
}

const count = (total: number, one: string, many = `${one}s`) => `${total} ${total === 1 ? one : many}`;

/** A line for the section list. `skipped` says why the website leaves the section out. */
export function sectionSummary(section: SectionContent): { title: string; detail: string; skipped: string | null } {
  const line = (title: string, detail: string, items?: unknown[], missing?: string) => ({
    title,
    detail,
    skipped: items && items.length === 0 ? `Not shown: no ${missing}` : null,
  });
  switch (section.type) {
    case "hero": {
      const { headline, slides } = section.content;
      return line(headline.map((part) => part.text).join(" "), count(slides.length, "product"), slides, "products chosen");
    }
    case "category_tiles": {
      const { heading, categoryIds } = section.content;
      return line(heading, count(categoryIds.length, "category", "categories"), categoryIds, "categories chosen");
    }
    case "product_row": {
      const { heading, productIds } = section.content;
      return line(heading, count(productIds.length, "product"), productIds, "products chosen");
    }
    case "collection_banner": {
      const { heading, mediaIds } = section.content;
      return line(heading, count(mediaIds.length, "picture"));
    }
    case "promo_rows": {
      const { rows } = section.content;
      return line(rows.map((row) => row.title).join(", "), count(rows.length, "row"), rows, "rows added");
    }
    case "recommend_teaser":
      return line(section.content.heading, "");
    case "feature_points": {
      const { heading, points } = section.content;
      return line(heading, count(points.length, "point"), points, "points added");
    }
  }
}

/** The API's field path as the form names it. Errors about one entry of an id list go on the list. */
export function formPath(path: string): string {
  return path
    .replace(/^content\./, "")
    .replace(/^rotateMs$/, "rotateSeconds")
    .replace(/^(productIds|categoryIds|mediaIds)\.\d+$/, "$1")
    .replace(/^slides\.\d+\.productId$/, "slides");
}
