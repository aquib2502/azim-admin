import { describe, expect, it } from "vitest";
import { inventoryHref, readInventoryFilters } from "./inventory-filters";

const none = { q: "", categoryId: "", state: "", shown: "all" } as const;

describe("inventory filters in the address", () => {
  it("reads nothing from a bare address", () => {
    expect(readInventoryFilters(new URLSearchParams())).toEqual(none);
    expect(inventoryHref(none)).toBe("/inventory");
  });

  it("writes and reads every filter", () => {
    const filters = { q: "white thobe", categoryId: "c1", state: "low", shown: "true" } as const;
    expect(inventoryHref(filters)).toBe("/inventory?q=white+thobe&categoryId=c1&state=low&active=true");
    expect(readInventoryFilters(new URL(inventoryHref(filters), "http://x").searchParams)).toEqual(filters);
  });

  it("ignores values the API would refuse", () => {
    expect(readInventoryFilters(new URLSearchParams("state=gone&active=yes&other=1"))).toEqual(none);
    expect(readInventoryFilters(new URLSearchParams(`q=${"a".repeat(300)}`)).q).toHaveLength(200);
  });
});
