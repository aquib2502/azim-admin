import { describe, expect, it } from "vitest";
import { buildHref, hrefError, parseHref } from "./link";

describe("hrefError", () => {
  it.each(["/", "/products", "/products?category=books", "#categories", "https://wa.me/917021087387", "tel:+917021087387", "mailto:a@b.in"])(
    "accepts %s",
    (href) => expect(hrefError(href)).toBeNull(),
  );

  it.each([
    "",
    "products",
    "//evil.example",
    "javascript:alert(1)",
    "data:text/html,x",
    "http://example.com",
    "/\\evil",
    "/a\tb",
    "https://a.in/\u007f",
    `/${"a".repeat(500)}`,
  ])("refuses %j", (href) => expect(hrefError(href)).not.toBeNull());
});

describe("link choices", () => {
  it.each([
    ["/products", "all", ""],
    ["/products?category=books", "category", "books"],
    ["/products?q=namaz%20guide", "search", "namaz guide"],
    ["/returns", "page", "returns"],
    ["#categories", "other", "#categories"],
    ["/products?category=books&sort=az", "other", "/products?category=books&sort=az"],
    ["/products?q=%E0", "other", "/products?q=%E0"],
    ["", "none", ""],
  ])("reads %s", (href, kind, value) => expect(parseHref(href)).toEqual({ kind, value }));

  it("builds the link for a choice, and nothing until the choice is complete", () => {
    expect(buildHref("all", "")).toBe("/products");
    expect(buildHref("category", "books")).toBe("/products?category=books");
    expect(buildHref("search", "namaz & dua")).toBe("/products?q=namaz%20%26%20dua");
    expect(buildHref("page", "faq")).toBe("/faq");
    expect(buildHref("category", "")).toBe("");
    expect(buildHref("search", "")).toBe("");
    expect(buildHref("page", "")).toBe("");
  });
});
