import type { Metadata } from "next";
import { InventoryList } from "@/features/inventory/components/inventory-list";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return <InventoryList />;
}
