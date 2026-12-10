import { describe, expect, it } from "vitest";
import type { Category } from "@/lib/types";
import { categoryChanges, categoryInput, emptyCategory, moveItem, toValues } from "./category-values";

const category: Category = {
  id: "c1",
  name: "Thobes",
  shortName: "Thobes",
  slug: "thobes",
  description: "",
  image: { id: "m1", path: "/media/a.webp", alt: "", width: 10, height: 10 },
  imageDisplay: "cover",
  order: 4,
  active: true,
  // jsonb gives object keys back in its own order.
  sizeGuide: { rows: [["52"]], columns: ["Size"] },
};

describe("category form values", () => {
  it("builds a new category without a slug or an order, so the server chooses them", () => {
    const input = categoryInput({ ...emptyCategory, name: " Thobes ", shortName: "Thobes" });
    expect(input).toEqual({
      name: "Thobes",
      shortName: "Thobes",
      description: "",
      imageId: null,
      imageDisplay: "cover",
      active: true,
      sizeGuide: null,
    });
  });

  it("sends only what changed, so a stale form cannot undo a change made elsewhere", () => {
    const start = toValues(category);
    expect(categoryChanges(start, toValues(category))).toEqual({});
    expect(categoryChanges(start, { ...start, name: "Thobes and kurtas" })).toEqual({ name: "Thobes and kurtas" });
    expect(categoryChanges(start, { ...start, imageId: null, sizeGuide: null })).toEqual({
      imageId: null,
      sizeGuide: null,
    });
  });

  it("does not send an emptied web address", () => {
    const start = toValues(category);
    expect(categoryChanges(start, { ...start, slug: "  " })).toEqual({});
  });
});

describe("moveItem", () => {
  it("swaps an item with its neighbour and keeps every id once", () => {
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  });

  it("does nothing past either end", () => {
    const ids = ["a", "b"];
    expect(moveItem(ids, 0, -1)).toBe(ids);
    expect(moveItem(ids, 1, 1)).toBe(ids);
  });
});
