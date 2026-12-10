import type { Category, Product } from "@/lib/types";

export const category = (id: string, over: Partial<Category> = {}): Category => ({
  id,
  name: `Category ${id}`,
  shortName: id,
  slug: id,
  description: "",
  image: null,
  imageDisplay: "cover",
  order: 0,
  active: true,
  sizeGuide: null,
  ...over,
});

export const product = (id: string, over: Partial<Product> = {}): Product => ({
  id,
  title: `Product ${id}`,
  slug: id,
  description: "",
  categoryId: "c1",
  active: true,
  featured: false,
  trackStock: false,
  version: 1,
  tags: [],
  needs: [],
  audiences: [],
  purposes: [],
  images: [],
  variants: [
    {
      id: `${id}-v`,
      size: null,
      colour: null,
      sku: id,
      pricePaise: null,
      salePricePaise: null,
      lowStockThreshold: null,
      stockOnHand: 0,
      active: true,
      hasHistory: false,
    },
  ],
  ...over,
});
