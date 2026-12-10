import { z } from "zod";
import { RUPEES_FORMAT, formatRupees, paiseToRupees, rupeesToPaise } from "@/lib/money";
import type { Audience, Id, ImageDisplay, Need, Product, ProductInput, Purpose, Variant } from "@/lib/types";

/**
 * One row of the variant grid. Prices are held as the rupee text typed, and turned into paise only
 * when sending. `key` identifies the row on screen: the variant's id once saved, a new one before.
 * `sku`, `stockOnHand` and `hasHistory` are shown, never sent.
 */
export type VariantRow = {
  key: string;
  id: Id | null;
  size: string | null;
  colourId: Id | null;
  sku: string | null;
  price: string;
  salePrice: string;
  lowStockThreshold: string;
  active: boolean;
  hasHistory: boolean;
  stockOnHand: number;
};

export type ImageRow = { mediaId: Id; colourId: Id | null; display: ImageDisplay };

/** What the product form holds. Field names follow the API's where they can, so its errors land beside them. */
export type ProductValues = {
  title: string;
  slug: string;
  description: string;
  /** "" until one is chosen. */
  categoryId: string;
  active: boolean;
  featured: boolean;
  tags: string[];
  needs: Need[];
  audiences: Audience[];
  purposes: Purpose[];
  images: ImageRow[];
  variants: VariantRow[];
};

export const NEEDS: { value: Need; label: string }[] = [
  { value: "books", label: "Books" },
  { value: "care", label: "Care" },
  { value: "prayer", label: "Prayer" },
  { value: "clothing", label: "Clothing" },
  { value: "gifts", label: "Gifts" },
];
export const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "myself", label: "Myself" },
  { value: "family", label: "Family" },
  { value: "someone", label: "Someone else" },
  { value: "child", label: "A child" },
  { value: "household", label: "The household" },
];
export const PURPOSES: { value: Purpose; label: string }[] = [
  { value: "everyday", label: "Everyday" },
  { value: "worship", label: "Worship" },
  { value: "learning", label: "Learning" },
  { value: "gifting", label: "Gifting" },
  { value: "occasion", label: "An occasion" },
];

export const MAX_VARIANTS = 100;
export const MAX_IMAGES = 50;
export const MAX_TAGS = 50;

let counter = 0;
const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `row-${(counter += 1)}`;

export function newVariant(size: string | null = null, colourId: Id | null = null): VariantRow {
  return {
    key: newKey(),
    id: null,
    size,
    colourId,
    sku: null,
    price: "",
    salePrice: "",
    lowStockThreshold: "",
    active: true,
    hasHistory: false,
    stockOnHand: 0,
  };
}

export const emptyProduct: ProductValues = {
  title: "",
  slug: "",
  description: "",
  categoryId: "",
  active: true,
  featured: false,
  tags: [],
  needs: [],
  audiences: [],
  purposes: [],
  images: [],
  variants: [],
};

/** A new product starts with one variant, with no size and no colour. */
export const newProductValues = (): ProductValues => ({ ...emptyProduct, variants: [newVariant()] });

const sizeKey = (size: string | null) => (size ?? "").trim().toLowerCase();
const comboKey = (size: string | null, colourId: Id | null) => `${sizeKey(size)}\u0000${colourId ?? ""}`;

/** Sizes typed as "S, M, L" or one to a line. */
export function parseSizes(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map((size) => size.trim())
    .filter(Boolean);
}

const LETTER_SIZES = ["xxs", "xs", "s", "m", "l", "xl", "xxl", "2xl", "xxxl", "3xl", "4xl", "5xl"];
const letterRank = (size: string) => {
  const rank = LETTER_SIZES.indexOf(size.toLowerCase());
  // 2XL and XXL are the same size, as are 3XL and XXXL.
  return rank === LETTER_SIZES.indexOf("2xl") ? rank - 1 : rank === LETTER_SIZES.indexOf("3xl") ? rank - 1 : rank;
};
const NUMBER = /^\d+(\.\d+)?$/;

/**
 * Sizes without repeats (ignoring case), in the order a customer expects: letter sizes from XS up,
 * number sizes rising. Any other mix keeps the order typed.
 */
export function orderSizes(sizes: string[]): string[] {
  const seen = new Set<string>();
  const unique = sizes
    .map((size) => size.trim())
    .filter((size) => size && !seen.has(size.toLowerCase()) && seen.add(size.toLowerCase()));
  if (unique.every((size) => NUMBER.test(size))) return [...unique].sort((a, b) => Number(a) - Number(b));
  if (unique.every((size) => letterRank(size) >= 0)) return [...unique].sort((a, b) => letterRank(a) - letterRank(b));
  return unique;
}

/**
 * The rows for every size with every colour, sizes first (S white, S black, M white…). A row that
 * already exists for a size and colour is kept as it is, with its id and prices. Other rows go,
 * except those with stock history, which cannot be removed: they stay at the end.
 * With no sizes, the rows are one per colour; with neither, one row with no size and no colour.
 */
export function buildVariants(sizes: string[], colourIds: Id[], existing: VariantRow[]): VariantRow[] {
  const sizeList: (string | null)[] = sizes.length ? sizes : [null];
  const colourList: (Id | null)[] = colourIds.length ? [...new Set(colourIds)] : [null];
  const byCombo = new Map(existing.map((variant) => [comboKey(variant.size, variant.colourId), variant]));

  const rows: VariantRow[] = [];
  const used = new Set<string>();
  for (const size of sizeList) {
    for (const colourId of colourList) {
      const key = comboKey(size, colourId);
      if (used.has(key)) continue;
      used.add(key);
      rows.push(byCombo.get(key) ?? newVariant(size, colourId));
    }
  }
  const kept = existing.filter((variant) => variant.hasHistory && !rows.includes(variant));
  return [...rows, ...kept];
}

/** The form's values for a saved product. */
export function toValues(product: Product): ProductValues {
  return {
    title: product.title,
    slug: product.slug,
    description: product.description,
    categoryId: product.categoryId,
    active: product.active,
    featured: product.featured,
    tags: [...product.tags],
    needs: [...product.needs],
    audiences: [...product.audiences],
    purposes: [...product.purposes],
    images: product.images.map((image) => ({
      mediaId: image.media.id,
      colourId: image.colourId,
      display: image.display,
    })),
    variants: product.variants.map((variant) => ({
      key: variant.id,
      id: variant.id,
      size: variant.size,
      colourId: variant.colour?.id ?? null,
      sku: variant.sku,
      price: paiseToRupees(variant.pricePaise),
      salePrice: paiseToRupees(variant.salePricePaise),
      lowStockThreshold: variant.lowStockThreshold === null ? "" : String(variant.lowStockThreshold),
      active: variant.active,
      hasHistory: variant.hasHistory,
      stockOnHand: variant.stockOnHand,
    })),
  };
}

/** Paise, or null for a blank or unreadable entry (the schema reports those). */
const paiseOf = (text: string) => {
  try {
    return rupeesToPaise(text);
  } catch {
    return null;
  }
};

const thresholdOf = (text: string) => (text.trim() === "" ? null : Number(text.trim()));

/** The body to send. Check the values with `productSchema` first. An empty web address is left out. */
export function productInput(values: ProductValues): ProductInput {
  const slug = values.slug.trim();
  const input: ProductInput = {
    title: values.title.trim(),
    description: values.description,
    categoryId: values.categoryId,
    active: values.active,
    featured: values.featured,
    tags: values.tags,
    needs: values.needs,
    audiences: values.audiences,
    purposes: values.purposes,
    images: values.images.map((image, order) => ({ ...image, order })),
    variants: values.variants.map((variant) => ({
      ...(variant.id === null ? {} : { id: variant.id }),
      size: variant.size?.trim() || null,
      colourId: variant.colourId,
      pricePaise: paiseOf(variant.price),
      salePricePaise: paiseOf(variant.salePrice),
      lowStockThreshold: thresholdOf(variant.lowStockThreshold),
      active: variant.active,
    })),
  };
  return slug ? { ...input, slug } : input;
}

const MAX_INT = 2_147_483_647;

const variantSchema = z
  .object({
    size: z.string().max(50, "Use at most 50 characters").nullable(),
    price: z.string(),
    salePrice: z.string(),
    lowStockThreshold: z.string(),
  })
  .loose()
  .superRefine((variant, context) => {
    const money = (field: "price" | "salePrice") => {
      try {
        return rupeesToPaise(variant[field]);
      } catch (error) {
        context.addIssue({ code: "custom", path: [field], message: (error as Error).message || RUPEES_FORMAT });
        return undefined;
      }
    };
    const price = money("price");
    const sale = money("salePrice");
    if (sale !== null && sale !== undefined && price !== undefined) {
      const message =
        price === null ? "Set a price before a sale price" : sale >= price ? "Must be lower than the price" : null;
      if (message) context.addIssue({ code: "custom", path: ["salePrice"], message });
    }
    const threshold = variant.lowStockThreshold.trim();
    if (threshold !== "" && (!/^\d+$/.test(threshold) || Number(threshold) > MAX_INT)) {
      context.addIssue({
        code: "custom",
        path: ["lowStockThreshold"],
        message: "Use a whole number, or leave it empty for the shop's default",
      });
    }
  });

/** The product form's checks; the same limits as the API's. */
export const productSchema = z
  .object({
    title: z.string().trim().min(1, "Enter the title").max(200, "Use at most 200 characters"),
    slug: z
      .string()
      .trim()
      .max(100, "Use at most 100 characters")
      .refine(
        (slug) => slug === "" || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug),
        "Use lower-case letters, digits and single hyphens",
      ),
    description: z.string().max(20_000, "Use at most 20,000 characters"),
    categoryId: z.string().min(1, "Choose a category"),
    tags: z.array(z.string()).max(MAX_TAGS, `Use at most ${MAX_TAGS} tags`),
    images: z.array(z.unknown()).max(MAX_IMAGES, `Use at most ${MAX_IMAGES} images`),
    variants: z
      .array(variantSchema)
      .min(1, "Add at least one variant")
      .max(MAX_VARIANTS, `Use at most ${MAX_VARIANTS} variants`),
  })
  .loose()
  .superRefine(({ variants }, context) => {
    const seen = new Set<string>();
    variants.forEach((variant, index) => {
      const key = comboKey(variant.size, (variant.colourId as Id | null | undefined) ?? null);
      if (seen.has(key)) {
        context.addIssue({
          code: "custom",
          path: ["variants", index, "size"],
          message: "Another variant already has this size and colour",
        });
      }
      seen.add(key);
    });
  });

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The latest saved copy with what was typed here on top: a field changed here (against `base`,
 * the copy the form was opened from) keeps the typed value, every other field takes the latest.
 * Variants are matched row by row on `key`; rows added elsewhere are added at the end, rows deleted
 * elsewhere are dropped, rows removed here stay removed.
 */
export function rebaseValues(base: ProductValues, mine: ProductValues, latest: ProductValues): ProductValues {
  const result = { ...latest };
  for (const field of Object.keys(latest) as (keyof ProductValues)[]) {
    if (field !== "variants" && !same(mine[field], base[field])) {
      (result as Record<string, unknown>)[field] = mine[field];
    }
  }
  if (same(mine.variants, base.variants)) return result;

  const baseRows = new Map(base.variants.map((row) => [row.key, row]));
  const latestRows = new Map(latest.variants.map((row) => [row.key, row]));
  const variants: VariantRow[] = [];
  for (const row of mine.variants) {
    const before = baseRows.get(row.key);
    if (!before) {
      variants.push(row);
      continue;
    }
    const now = latestRows.get(row.key);
    if (!now) continue;
    const merged = { ...now };
    for (const field of Object.keys(now) as (keyof VariantRow)[]) {
      if (!same(row[field], before[field])) (merged as Record<string, unknown>)[field] = row[field];
    }
    variants.push(merged);
  }
  for (const row of latest.variants) {
    if (!baseRows.has(row.key)) variants.push(row);
  }
  result.variants = variants;
  return result;
}

/** What the shop charges, over the variants it sells: "₹90.00", "₹90.00 – ₹100.00" or "On request". */
export function priceSummary(variants: Variant[]): string {
  const prices = variants.flatMap((variant) =>
    variant.active ? (variant.salePricePaise ?? variant.pricePaise ?? []) : [],
  );
  if (!prices.length) return "On request";
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high ? formatRupees(low) : `${formatRupees(low)} – ${formatRupees(high)}`;
}
