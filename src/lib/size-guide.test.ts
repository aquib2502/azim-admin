import { describe, expect, it } from "vitest";
import {
  addColumn,
  addRow,
  cleanSizeGuide,
  newSizeGuide,
  removeColumn,
  removeRow,
  setCell,
  setColumn,
  sizeGuideError,
} from "./size-guide";

const guide = {
  columns: ["Size", "Chest"],
  rows: [
    ["S", "40"],
    ["M", "42"],
  ],
};

describe("size guide", () => {
  it("starts with a Size column, one blank column and one blank row", () => {
    expect(newSizeGuide()).toEqual({ columns: ["Size", ""], rows: [["", ""]] });
  });

  it("keeps every row as long as the headings", () => {
    expect(addColumn(guide).rows).toEqual([
      ["S", "40", ""],
      ["M", "42", ""],
    ]);
    expect(removeColumn(guide, 0)).toEqual({ columns: ["Chest"], rows: [["40"], ["42"]] });
    expect(addRow(guide).rows).toHaveLength(3);
    expect(addRow(guide).rows[2]).toEqual(["", ""]);
    expect(removeRow(guide, 0).rows).toEqual([["M", "42"]]);
  });

  it("never removes the last column or passes the server's limits", () => {
    const one = { columns: ["Size"], rows: [] };
    expect(removeColumn(one, 0)).toBe(one);
    const wide = { columns: Array.from({ length: 20 }, () => "c"), rows: [] };
    expect(addColumn(wide)).toBe(wide);
    const long = { columns: ["c"], rows: Array.from({ length: 100 }, () => [""]) };
    expect(addRow(long)).toBe(long);
  });

  it("changes one heading or cell without touching the original", () => {
    expect(setColumn(guide, 1, "Length").columns).toEqual(["Size", "Length"]);
    expect(setCell(guide, 1, 1, "43").rows[1]).toEqual(["M", "43"]);
    expect(guide.rows[1]).toEqual(["M", "42"]);
  });

  it("trims what was typed and drops rows left entirely blank", () => {
    expect(
      cleanSizeGuide({
        columns: [" Size ", "Chest"],
        rows: [
          [" S ", ""],
          ["", "  "],
        ],
      }),
    ).toEqual({ columns: ["Size", "Chest"], rows: [["S", ""]] });
    expect(cleanSizeGuide(null)).toBeNull();
  });

  it("asks for every column to be named", () => {
    expect(sizeGuideError(null)).toBeNull();
    expect(sizeGuideError(guide)).toBeNull();
    expect(sizeGuideError(newSizeGuide())).toBe("Name every column of the size guide, or remove the empty one.");
  });
});
