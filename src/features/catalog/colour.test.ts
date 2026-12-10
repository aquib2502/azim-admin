import { describe, expect, it } from "vitest";
import { normaliseHex } from "./colour";

describe("normaliseHex", () => {
  it("gives #rrggbb in lower case, with or without the #", () => {
    expect(normaliseHex("#1A2B3C")).toBe("#1a2b3c");
    expect(normaliseHex("  1a2b3c ")).toBe("#1a2b3c");
  });

  it("refuses anything else", () => {
    for (const text of ["", "#fff", "#12345", "#1234567", "black", "#gggggg"]) {
      expect(normaliseHex(text)).toBeNull();
    }
  });
});
