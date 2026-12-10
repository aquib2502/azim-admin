import type { Metadata } from "next";
import { ColourList } from "@/features/catalog/components/colour-list";

export const metadata: Metadata = { title: "Colours" };

export default function ColoursPage() {
  return <ColourList />;
}
