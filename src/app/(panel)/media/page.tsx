import type { Metadata } from "next";
import { MediaLibrary } from "@/features/media/components/media-library";

export const metadata: Metadata = { title: "Photos" };

export default function MediaPage() {
  return <MediaLibrary />;
}
