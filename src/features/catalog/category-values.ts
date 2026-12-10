import { cleanSizeGuide } from "@/lib/size-guide";
import type { Category, CategoryInput, Id, ImageDisplay, SizeGuide } from "@/lib/types";

/** What the category form holds. Field names match the API's, so its field errors land beside them. */
export type CategoryValues = {
  name: string;
  shortName: string;
  slug: string;
  description: string;
  imageId: Id | null;
  imageDisplay: ImageDisplay;
  active: boolean;
  sizeGuide: SizeGuide;
};

export const emptyCategory: CategoryValues = {
  name: "",
  shortName: "",
  slug: "",
  description: "",
  imageId: null,
  imageDisplay: "cover",
  active: true,
  sizeGuide: null,
};

export const toValues = (category: Category): CategoryValues => ({
  name: category.name,
  shortName: category.shortName,
  slug: category.slug,
  description: category.description,
  imageId: category.image?.id ?? null,
  imageDisplay: category.imageDisplay,
  active: category.active,
  // Rebuilt so the key order is always the same: the database returns it as it likes.
  sizeGuide: category.sizeGuide && { columns: category.sizeGuide.columns, rows: category.sizeGuide.rows },
});

const tidy = (values: CategoryValues) => ({
  ...values,
  name: values.name.trim(),
  shortName: values.shortName.trim(),
  slug: values.slug.trim(),
  sizeGuide: cleanSizeGuide(values.sizeGuide),
});

/** The body of a new category. An empty web address is left for the server to make from the name. */
export function categoryInput(values: CategoryValues): CategoryInput {
  const { slug, ...input } = tidy(values);
  return slug ? { ...input, slug } : input;
}

/**
 * The fields that differ from what the form started with. Only these are sent, so a form opened a
 * while ago cannot put back something changed since (the active switch on the list, say).
 */
export function categoryChanges(start: CategoryValues, now: CategoryValues): Partial<CategoryInput> {
  const before = tidy(start);
  const after = tidy(now);
  const changed = (Object.keys(after) as (keyof CategoryValues)[]).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]) && !(key === "slug" && !after.slug),
  );
  return Object.fromEntries(changed.map((key) => [key, after[key]]));
}

/** The list with the item at `index` swapped with its neighbour; the same list at either end. */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
