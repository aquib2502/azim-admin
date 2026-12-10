import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps a path inside the panel", () => {
    expect(safeNext("/products?page=2")).toBe("/products?page=2");
    expect(safeNext("/inventory#low")).toBe("/inventory#low");
  });

  it.each([
    null,
    "",
    "https://evil.example/",
    "//evil.example/x",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "products",
    "/login",
    "/login?next=/x",
    "/%2F%2Fevil.example",
    "/\t/evil.example",
    // Dot segments collapse to a protocol-relative path after normalising.
    "/..//evil.example",
    "/.//evil.example/x",
    "/%2e%2e//evil.example",
    "/a/..//evil.example",
  ])("sends %j to the dashboard", (value) => {
    expect(safeNext(value)).toBe("/");
  });
});
