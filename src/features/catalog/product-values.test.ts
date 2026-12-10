import { describe, expect, it } from "vitest";
import type { Colour, Product, Variant } from "@/lib/types";
import {
  buildVariants,
  emptyProduct,
  newVariant,
  orderSizes,
  parseSizes,
  priceSummary,
  productInput,
  productSchema,
  rebaseValues,
  toValues,
  type ProductValues,
  type VariantRow,
} from "./product-values";

const white: Colour = { id: "white", name: "White", hex: "#ffffff" };
const black: Colour = { id: "black", name: "Black", hex: "#000000" };

const row = (changes: Partial<VariantRow>): VariantRow => ({ ...newVariant(), ...changes });
const pairs = (rows: VariantRow[]) => rows.map((variant) => [variant.size, variant.colourId]);

describe("buildVariants", () => {
  it("makes one row for every size and colour, sizes first", () => {
    const rows = buildVariants(["S", "M"], [white.id, black.id], []);
    expect(rows).toHaveLength(4);
    expect(pairs(rows)).toEqual([
      ["S", "white"],
      ["S", "black"],
      ["M", "white"],
      ["M", "black"],
    ]);
    expect(rows.every((variant) => variant.id === null && variant.price === "" && variant.active)).toBe(true);
    expect(new Set(rows.map((variant) => variant.key)).size).toBe(4);
  });

  it("keeps the ids, prices and keys of rows that match when regenerating", () => {
    const small = row({ id: "v1", size: "S", colourId: "white", price: "90", salePrice: "80", sku: "AZ-AAAAAA" });
    const rows = buildVariants(["S", "M", "L"], [white.id], [small]);
    expect(pairs(rows)).toEqual([
      ["S", "white"],
      ["M", "white"],
      ["L", "white"],
    ]);
    expect(rows[0]).toEqual(small);
    expect(rows[1].id).toBeNull();
  });

  it("matches sizes whatever their case or spacing", () => {
    const small = row({ id: "v1", size: "s ", colourId: null, price: "90" });
    const rows = buildVariants(["S"], [], [small]);
    expect(rows).toEqual([small]);
  });

  it("makes one row with no size and no colour when given neither", () => {
    const rows = buildVariants([], [], []);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ size: null, colourId: null, id: null });
  });

  it("makes rows for sizes alone, or colours alone", () => {
    expect(pairs(buildVariants(["52", "54"], [], []))).toEqual([
      ["52", null],
      ["54", null],
    ]);
    expect(pairs(buildVariants([], [black.id], []))).toEqual([[null, "black"]]);
  });

  it("drops rows no longer wanted, but keeps those with stock history at the end", () => {
    const kept = row({ id: "v1", size: "XL", colourId: "white", hasHistory: true });
    const dropped = row({ id: "v2", size: "XXL", colourId: "white" });
    const rows = buildVariants(["S"], [white.id], [kept, dropped]);
    expect(pairs(rows)).toEqual([
      ["S", "white"],
      ["XL", "white"],
    ]);
    expect(rows[1]).toBe(kept);
  });

  it("ignores repeated sizes and colours", () => {
    expect(buildVariants(["S", "s", "S"], [white.id, white.id], [])).toHaveLength(1);
  });
});

describe("parseSizes and orderSizes", () => {
  it("reads sizes typed with commas or on separate lines", () => {
    expect(parseSizes(" S, M ,\nL,, ")).toEqual(["S", "M", "L"]);
  });

  it("puts letter sizes in the order people expect", () => {
    expect(orderSizes(["XL", "M", "S", "L", "XS", "XXL"])).toEqual(["XS", "S", "M", "L", "XL", "XXL"]);
    expect(orderSizes(["3XL", "m", "2XL"])).toEqual(["m", "2XL", "3XL"]);
  });

  it("puts number sizes in rising order", () => {
    expect(orderSizes(["56", "52", "54", "58.5"])).toEqual(["52", "54", "56", "58.5"]);
  });

  it("keeps the typed order when the sizes are of no known kind, and drops repeats", () => {
    expect(orderSizes(["Free size", "Child", "S"])).toEqual(["Free size", "Child", "S"]);
    expect(orderSizes(["M", "m", "S"])).toEqual(["S", "M"]);
  });
});

const variant = (changes: Partial<Variant>): Variant => ({
  id: "v1",
  size: "M",
  colour: white,
  sku: "AZ-AAAAAA",
  pricePaise: 9050,
  salePricePaise: null,
  lowStockThreshold: null,
  stockOnHand: 4,
  active: true,
  hasHistory: false,
  ...changes,
});

const product: Product = {
  id: "p1",
  title: "White thobe",
  slug: "white-thobe",
  description: "Cotton",
  categoryId: "thobes",
  active: true,
  featured: false,
  trackStock: false,
  version: 3,
  tags: ["eid"],
  needs: ["clothing"],
  audiences: ["myself"],
  purposes: ["worship"],
  images: [
    {
      id: "i1",
      media: { id: "m1", path: "/media/a.webp", alt: "", width: 10, height: 10 },
      colourId: "white",
      display: "photo",
      order: 0,
    },
  ],
  variants: [variant({}), variant({ id: "v2", size: "L", pricePaise: null, lowStockThreshold: 2, hasHistory: true })],
};

describe("toValues and productInput", () => {
  it("holds prices as rupee text and sends them back as paise", () => {
    const values = toValues(product);
    expect(values.variants[0]).toMatchObject({ id: "v1", size: "M", colourId: "white", price: "90.50", salePrice: "" });
    expect(values.variants[1]).toMatchObject({ price: "", lowStockThreshold: "2", hasHistory: true });

    expect(productInput(values)).toEqual({
      title: "White thobe",
      slug: "white-thobe",
      description: "Cotton",
      categoryId: "thobes",
      active: true,
      featured: false,
      tags: ["eid"],
      needs: ["clothing"],
      audiences: ["myself"],
      purposes: ["worship"],
      images: [{ mediaId: "m1", colourId: "white", display: "photo", order: 0 }],
      variants: [
        {
          id: "v1",
          size: "M",
          colourId: "white",
          pricePaise: 9050,
          salePricePaise: null,
          lowStockThreshold: null,
          active: true,
        },
        { id: "v2", size: "L", colourId: "white", pricePaise: null, salePricePaise: null, lowStockThreshold: 2, active: true },
      ],
    });
  });

  it("leaves out the web address when it is empty, and new variants have no id", () => {
    const input = productInput({
      ...emptyProduct,
      title: "  Miswak ",
      categoryId: "care",
      variants: [row({ size: " ", price: "40" })],
    });
    expect(input).not.toHaveProperty("slug");
    expect(input.title).toBe("Miswak");
    expect(input.variants).toEqual([
      { size: null, colourId: null, pricePaise: 4000, salePricePaise: null, lowStockThreshold: null, active: true },
    ]);
  });
});

const valid = (changes: Partial<ProductValues> = {}): ProductValues => ({
  ...emptyProduct,
  title: "Prayer cap",
  categoryId: "caps",
  variants: [row({ price: "120" })],
  ...changes,
});

const issues = (values: ProductValues) => {
  const result = productSchema.safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join("."), issue.message]));
};

describe("productSchema", () => {
  it("accepts a plain product", () => {
    expect(issues(valid())).toEqual({});
  });

  it("asks for a title and a category", () => {
    expect(issues(valid({ title: " ", categoryId: "" }))).toEqual({
      title: "Enter the title",
      categoryId: "Choose a category",
    });
  });

  it("checks each price, and that a sale price is lower than the price", () => {
    const result = issues(
      valid({
        variants: [
          row({ size: "S", price: "90.505" }),
          row({ size: "M", price: "100", salePrice: "100" }),
          row({ size: "L", price: "", salePrice: "50" }),
          row({ size: "XL", price: "100", salePrice: "99.99" }),
        ],
      }),
    );
    expect(result).toEqual({
      "variants.0.price": "Use rupees with up to two decimals, like 1250 or 1250.50",
      "variants.1.salePrice": "Must be lower than the price",
      "variants.2.salePrice": "Set a price before a sale price",
    });
  });

  it("refuses two variants with the same size and colour", () => {
    const result = issues(valid({ variants: [row({ size: "M" }), row({ size: "m " })] }));
    expect(result).toEqual({ "variants.1.size": "Another variant already has this size and colour" });
  });

  it("checks the low stock alert is a whole number", () => {
    expect(issues(valid({ variants: [row({ lowStockThreshold: "2.5" })] }))).toEqual({
      "variants.0.lowStockThreshold": "Use a whole number, or leave it empty for the shop's default",
    });
  });

  it("needs at least one variant", () => {
    expect(issues(valid({ variants: [] }))).toEqual({ variants: "Add at least one variant" });
  });
});

describe("rebaseValues", () => {
  const base = toValues(product);
  const [m, l] = base.variants;

  it("takes what changed elsewhere and keeps what was typed here", () => {
    const mine: ProductValues = { ...base, title: "White thobe, cotton" };
    const latest: ProductValues = { ...base, active: false, description: "Changed elsewhere" };
    expect(rebaseValues(base, mine, latest)).toEqual({
      values: { ...latest, title: "White thobe, cotton" },
      conflicts: [],
    });
  });

  it("reports a field changed on both sides, with both values", () => {
    const mine: ProductValues = { ...base, title: "Mine", tags: ["eid", "summer"] };
    const latest: ProductValues = { ...base, title: "Theirs", tags: ["eid", "winter"] };
    const { values, conflicts } = rebaseValues(base, mine, latest);
    expect(values.title).toBe("Mine");
    expect(conflicts).toEqual([
      { kind: "both", field: "title", mine: "Mine", theirs: "Theirs" },
      { kind: "both", field: "tags", mine: ["eid", "summer"], theirs: ["eid", "winter"] },
    ]);
  });

  it("does not report the same change made on both sides", () => {
    const mine: ProductValues = { ...base, title: "Same" };
    expect(rebaseValues(base, mine, { ...base, title: "Same" }).conflicts).toEqual([]);
  });

  it("merges variants by row: typed fields win, other fields and new rows come from the latest copy", () => {
    const mine: ProductValues = {
      ...base,
      variants: [{ ...m, price: "95" }, l, row({ key: "new", size: "XL", price: "100" })],
    };
    const added = row({ key: "elsewhere", id: "v3", size: "S", colourId: "white" });
    const latest: ProductValues = {
      ...base,
      variants: [{ ...m, active: false, sku: "AZ-BBBBBB" }, { ...l, stockOnHand: 9 }, added],
    };
    const { values, conflicts } = rebaseValues(base, mine, latest);
    expect(values.variants.map((item) => item.key)).toEqual([m.key, l.key, "new", "elsewhere"]);
    expect(values.variants[0]).toMatchObject({ price: "95", active: false, sku: "AZ-BBBBBB" });
    expect(values.variants[1]).toMatchObject({ stockOnHand: 9 });
    expect(conflicts).toEqual([]);
  });

  it("reports a variant field changed on both sides", () => {
    const mine: ProductValues = { ...base, variants: [{ ...m, price: "95" }, l] };
    const latest: ProductValues = { ...base, variants: [{ ...m, price: "100" }, l] };
    const { values, conflicts } = rebaseValues(base, mine, latest);
    expect(values.variants[0].price).toBe("95");
    expect(conflicts).toEqual([{ kind: "bothVariant", row: values.variants[0], field: "price", mine: "95", theirs: "100" }]);
  });

  it("keeps their order of the rows unless the rows were reordered here", () => {
    const edited: ProductValues = { ...base, variants: [{ ...m, price: "95" }, l] };
    const reordered: ProductValues = { ...base, variants: [l, m] };
    const theirs: ProductValues = { ...base, variants: [l, m] };
    expect(rebaseValues(base, edited, theirs).values.variants.map((item) => item.key)).toEqual([l.key, m.key]);
    expect(rebaseValues(base, reordered, base).values.variants.map((item) => item.key)).toEqual([l.key, m.key]);
  });

  it("keeps a row added here next to the row it was added beside", () => {
    const added = row({ key: "new", size: "50" });
    const atTop: ProductValues = { ...base, variants: [added, m, l] };
    const stockOnly: ProductValues = { ...base, variants: [m, { ...l, stockOnHand: 9 }] };
    expect(rebaseValues(base, atTop, stockOnly).values.variants.map((item) => item.key)).toEqual(["new", m.key, l.key]);

    const afterM: ProductValues = { ...base, variants: [m, added, l] };
    const theirOrder: ProductValues = { ...base, variants: [l, m] };
    expect(rebaseValues(base, afterM, theirOrder).values.variants.map((item) => item.key)).toEqual([l.key, m.key, "new"]);
  });

  it("reports an edited row deleted elsewhere, and a removed row changed elsewhere", () => {
    const editedGone: ProductValues = { ...base, variants: [{ ...m, price: "95" }, l] };
    const deleted = rebaseValues(base, editedGone, { ...base, variants: [l] });
    expect(deleted.values.variants.map((item) => item.key)).toEqual([l.key]);
    expect(deleted.conflicts).toEqual([{ kind: "deletedElsewhere", row: { ...m, price: "95" } }]);

    const free = { ...m, hasHistory: false };
    const start: ProductValues = { ...base, variants: [free, l] };
    const removed = rebaseValues(start, { ...start, variants: [l] }, { ...start, variants: [{ ...free, price: "99" }, l] });
    expect(removed.values.variants.map((item) => item.key)).toEqual([l.key]);
    expect(removed.conflicts).toEqual([{ kind: "removedHere", row: { ...free, price: "99" } }]);
  });

  it("puts back the size and colour of a row that now has stock history, and restores it if removed", () => {
    const free = { ...m, hasHistory: false };
    const other = { ...l, hasHistory: false };
    const start: ProductValues = { ...base, variants: [free, other] };
    const mine: ProductValues = { ...start, variants: [{ ...free, size: "XL", price: "95" }] };
    const latest: ProductValues = {
      ...start,
      variants: [
        { ...free, hasHistory: true },
        { ...other, hasHistory: true },
      ],
    };
    const { values, conflicts } = rebaseValues(start, mine, latest);
    expect(values.variants).toEqual([
      { ...free, hasHistory: true, price: "95" },
      { ...other, hasHistory: true },
    ]);
    expect(conflicts).toEqual([
      { kind: "locked", row: values.variants[0], restored: false },
      { kind: "locked", row: values.variants[1], restored: true },
    ]);
  });

  it("is the latest copy when nothing was typed", () => {
    const latest: ProductValues = { ...base, title: "Renamed" };
    expect(rebaseValues(base, base, latest)).toEqual({ values: latest, conflicts: [] });
  });
});

describe("priceSummary", () => {
  it("shows the effective price, or its range, over variants in the shop", () => {
    expect(priceSummary([variant({ pricePaise: 9000 })])).toBe("₹90.00");
    expect(
      priceSummary([
        variant({ pricePaise: 12000, salePricePaise: 10000 }),
        variant({ pricePaise: 9000 }),
        variant({ pricePaise: 1000, active: false }),
      ]),
    ).toBe("₹90.00 – ₹100.00");
  });

  it("says when no variant in the shop has a price", () => {
    expect(priceSummary([variant({ pricePaise: null })])).toBe("On request");
    expect(priceSummary([variant({ pricePaise: 100, active: false })])).toBe("On request");
  });
});
