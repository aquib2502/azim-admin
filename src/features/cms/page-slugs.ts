import type { PageSlug } from "@/lib/types";

/** The website has these seven pages and no others. The names are for the panel; each page has its own title. */
export const PAGES: { slug: PageSlug; name: string }[] = [
  { slug: "about", name: "About" },
  { slug: "contact", name: "Contact" },
  { slug: "faq", name: "FAQ" },
  { slug: "shipping", name: "Shipping" },
  { slug: "returns", name: "Returns" },
  { slug: "privacy", name: "Privacy" },
  { slug: "terms", name: "Terms" },
];

export const pageName = (slug: string) => PAGES.find((page) => page.slug === slug)?.name;
