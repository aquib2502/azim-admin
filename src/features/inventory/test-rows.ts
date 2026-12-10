import type { InventoryRow, StockMovement } from "@/lib/types";

/** Made-up rows for tests. */
export const thobe: InventoryRow = {
  variantId: "v1",
  productId: "p1",
  productTitle: "Thobe",
  categoryName: "Clothing",
  variantLabel: "M / White",
  sku: "AZ-AAAAAA",
  trackStock: true,
  stockOnHand: 5,
  threshold: 3,
  state: "in_stock",
  variantActive: true,
  productActive: true,
  pricePaise: 150000,
  salePricePaise: null,
};

export const attar: InventoryRow = {
  ...thobe,
  variantId: "v2",
  productId: "p2",
  productTitle: "Attar",
  variantLabel: "",
  sku: "AZ-BBBBBB",
  stockOnHand: 2,
  state: "low",
};

export const movement: StockMovement = {
  id: "m1",
  variantId: "v1",
  productTitle: "Thobe",
  variantLabel: "M / White",
  sku: "AZ-AAAAAA",
  reason: "removed",
  quantity: -7,
  balanceAfter: 3,
  note: "Counter sale",
  userEmail: "owner@example.com",
  createdAt: "2026-12-09T20:00:00.000Z",
};
