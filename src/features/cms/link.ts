import { pageName } from "./page-slugs";

/** The API's rule for a link (backend cms/schema.ts), so a refusal is explained before saving. */
export function hrefError(typed: string): string | null {
  const href = typed.trim();
  if (!href) return "Choose where it goes";
  if (href.length > 500) return "At most 500 characters";
  if (!/^(\/(?!\/)|#|https:\/\/|tel:|mailto:)/.test(href)) return 'Start with "/", "#", "https://", "tel:" or "mailto:"';
  if (/[\u0000-\u001f\u007f\\]/.test(href)) return "Remove backslashes, tabs and line breaks";
  return null;
}

/** The ready-made choices offered beside a free link, so no address has to be typed. */
export type LinkKind = "none" | "all" | "category" | "search" | "page" | "other";

const CATEGORY = "/products?category=";
const SEARCH = "/products?q=";

/** `value` is the category's web address, the search words, the page, or the whole link. */
export function parseHref(href: string): { kind: LinkKind; value: string } {
  if (href === "") return { kind: "none", value: "" };
  if (href === "/products") return { kind: "all", value: "" };
  const page = href.slice(1);
  if (href.startsWith("/") && pageName(page)) return { kind: "page", value: page };
  for (const [prefix, kind] of [[CATEGORY, "category"], [SEARCH, "search"]] as const) {
    const rest = href.slice(prefix.length);
    if (href.startsWith(prefix) && rest && !/[&#]/.test(rest)) {
      try {
        return { kind, value: decodeURIComponent(rest) };
      } catch {
        // Not an address this form made: shown as typed.
      }
    }
  }
  return { kind: "other", value: href };
}

export function buildHref(kind: LinkKind, value: string): string {
  switch (kind) {
    case "all":
      return "/products";
    case "category":
      return value ? `${CATEGORY}${encodeURIComponent(value)}` : "";
    case "search":
      return value ? `${SEARCH}${encodeURIComponent(value)}` : "";
    case "page":
      return value ? `/${value}` : "";
    case "other":
      return value;
    case "none":
      return "";
  }
}
