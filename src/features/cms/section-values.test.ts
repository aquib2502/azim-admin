import { describe, expect, it } from "vitest";
import type { SectionContent } from "@/lib/types";
import {
  SECTION_TYPES,
  dropMissing,
  formPath,
  referencedIds,
  sectionDefaults,
  sectionSchemas,
  sectionSummary,
  toContent,
  toForm,
  type FormValues,
  type SectionType,
} from "./section-values";

const link = { label: "Shop", href: "/products" };

/** The defaults with only what the owner must type filled in. */
function filled<T extends SectionType>(type: T): FormValues[T] {
  const values = structuredClone(toForm(type, sectionDefaults(type))) as Record<string, unknown>;
  const required: Record<SectionType, Record<string, unknown>> = {
    hero: { headline: [{ text: "Books", style: "strong" }], primary: link, secondary: link },
    category_tiles: { heading: "Heading" },
    product_row: { heading: "Heading" },
    collection_banner: { sectionHeading: "More", heading: "Books", button: link },
    promo_rows: { rows: [{ title: "Care", text: "", mediaId: "m1", fit: "cover", link }] },
    recommend_teaser: { heading: "Heading" },
    feature_points: { heading: "Heading", points: [{ icon: "search", title: "Search", text: "" }] },
  };
  return { ...values, ...required[type] } as FormValues[T];
}

describe("section defaults", () => {
  it("lists the seven types", () => {
    expect(SECTION_TYPES.map((item) => item.type)).toEqual([
      "hero",
      "category_tiles",
      "product_row",
      "collection_banner",
      "promo_rows",
      "recommend_teaser",
      "feature_points",
    ]);
  });

  it.each(SECTION_TYPES.map((item) => item.type))("%s: pass the schema once required fields are filled", (type) => {
    const result = sectionSchemas[type].safeParse(filled(type));
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("holds no wording of its own", () => {
    for (const { type } of SECTION_TYPES) {
      const strings: string[] = [];
      JSON.stringify(sectionDefaults(type), (key, value) => {
        if (["text", "heading", "sectionHeading", "label", "title", "href"].includes(key) && typeof value === "string") strings.push(value);
        return value;
      });
      expect(strings.every((value) => value === "")).toBe(true);
    }
  });
});

describe("section rules", () => {
  const issues = (type: SectionType, values: unknown) =>
    sectionSchemas[type].safeParse(values).error?.issues.map((issue) => issue.path.join(".")) ?? [];

  it("refuses the same product, category or image twice", () => {
    expect(issues("product_row", { ...filled("product_row"), productIds: ["a", "a"] })).toEqual(["productIds"]);
    expect(issues("category_tiles", { ...filled("category_tiles"), categoryIds: ["a", "a"] })).toEqual(["categoryIds"]);
    expect(issues("collection_banner", { ...filled("collection_banner"), mediaIds: ["a", "a"] })).toEqual(["mediaIds"]);
    const slide = { productId: "p", fit: "cover", backdrop: null };
    expect(issues("hero", { ...filled("hero"), slides: [slide, slide] })).toEqual(["slides"]);
    const row = filled("promo_rows").rows[0];
    expect(issues("promo_rows", { rows: [row, row] })).toEqual(["rows.1.mediaId"]);
  });

  it("keeps the order of a list", () => {
    const parsed = sectionSchemas.product_row.parse({ ...filled("product_row"), productIds: ["c", "a", "b"] });
    expect(parsed.productIds).toEqual(["c", "a", "b"]);
  });

  it("takes at most five banner images", () => {
    expect(issues("collection_banner", { ...filled("collection_banner"), mediaIds: ["1", "2", "3", "4", "5", "6"] })).toEqual(["mediaIds"]);
  });

  it("holds the hero's turn in seconds, 2 to 15", () => {
    expect(toForm("hero", sectionDefaults("hero")).rotateSeconds).toBe("3");
    for (const bad of ["", "1.9", "15.5", "x"]) {
      expect(issues("hero", { ...filled("hero"), rotateSeconds: bad })).toEqual(["rotateSeconds"]);
    }
    expect(toContent("hero", sectionSchemas.hero.parse({ ...filled("hero"), rotateSeconds: " 4.5 " })).rotateMs).toBe(4500);
  });

  it("takes a backdrop colour like #rrggbb or none, and stores it in lower case", () => {
    const slide = { productId: "p", fit: "contain", backdrop: "#D9CDB8" };
    expect(sectionSchemas.hero.parse({ ...filled("hero"), slides: [slide] }).slides[0].backdrop).toBe("#d9cdb8");
    expect(issues("hero", { ...filled("hero"), slides: [{ ...slide, backdrop: "red" }] })).toEqual(["slides.0.backdrop"]);
  });

  it("refuses a link that leaves the allowed forms", () => {
    expect(issues("collection_banner", { ...filled("collection_banner"), button: { label: "Go", href: "//evil" } })).toEqual(["button.href"]);
  });
});

describe("deleted records", () => {
  const known = { products: new Set(["p1"]), categories: new Set(["c1"]), media: new Set(["m1"]) };

  it("names what a section refers to", () => {
    const hero = { ...filled("hero"), slides: [{ productId: "p1", fit: "cover" as const, backdrop: null }] };
    expect(referencedIds("hero", hero)).toEqual({ products: ["p1"], categories: [], media: [] });
    expect(referencedIds("promo_rows", filled("promo_rows"))).toEqual({ products: [], categories: [], media: ["m1"] });
  });

  it("drops them from lists, keeping the order, and says so", () => {
    const row = dropMissing("product_row", { heading: "H", productIds: ["gone", "p1", "gone2"] }, known);
    expect(row.values.productIds).toEqual(["p1"]);
    expect(row.notes).toEqual(["2 deleted products were removed."]);
    const slides = [{ productId: "gone", fit: "cover" as const, backdrop: null }];
    expect(dropMissing("hero", { ...filled("hero"), slides }, known).values.slides).toEqual([]);
    expect(dropMissing("category_tiles", { heading: "H", text: "", categoryIds: ["x", "c1"] }, known).notes).toEqual(["1 deleted category was removed."]);
    expect(dropMissing("collection_banner", { ...filled("collection_banner"), mediaIds: ["x"] }, known).notes).toEqual(["1 deleted image was removed."]);
  });

  it("empties a promo row's deleted image and keeps its words", () => {
    const rows = [{ ...filled("promo_rows").rows[0], mediaId: "gone" }];
    const result = dropMissing("promo_rows", { rows }, known);
    expect(result.values.rows[0]).toMatchObject({ mediaId: "", title: "Care" });
    expect(result.notes).toEqual(["The image of row 1 was deleted. Choose another."]);
  });

  it("says nothing when everything still exists", () => {
    expect(dropMissing("product_row", { heading: "H", productIds: ["p1"] }, known).notes).toEqual([]);
  });
});

describe("list summaries and server field paths", () => {
  it("names a section by its words and says why the website skips it", () => {
    const empty: SectionContent = { type: "product_row", content: { heading: "Featured", productIds: [] } };
    expect(sectionSummary(empty)).toEqual({ title: "Featured", detail: "0 products", skipped: "Not shown: no products chosen" });
    const banner: SectionContent = { type: "collection_banner", content: { sectionHeading: "More", heading: "Books", text: "", button: link, mediaIds: [] } };
    expect(sectionSummary(banner).skipped).toBeNull();
  });

  it("maps the API's paths onto the form's", () => {
    expect(formPath("content.rotateMs")).toBe("rotateSeconds");
    expect(formPath("content.productIds.3")).toBe("productIds");
    expect(formPath("content.slides.1.productId")).toBe("slides");
    expect(formPath("content.rows.1.mediaId")).toBe("rows.1.mediaId");
    expect(formPath("content.primary.href")).toBe("primary.href");
  });
});
