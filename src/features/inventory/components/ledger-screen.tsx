"use client";

import { useSearchParams } from "next/navigation";
import { LedgerList } from "./ledger-list";

/** The ledger as the address asks for it. Another item starts with fresh filters. */
export function LedgerScreen() {
  const params = useSearchParams();
  const variantId = params.get("variantId") ?? "";
  const productId = params.get("productId") ?? "";
  return <LedgerList key={`${variantId}:${productId}`} variantId={variantId} productId={productId} />;
}
