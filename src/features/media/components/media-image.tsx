import type { Media } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * An uploaded picture. `/media/<uuid>.webp` is rewritten to the API, which has already resized and
 * compressed it, so a plain img is used rather than next/image.
 */
export function MediaImage({ media, alt = media.alt, className }: { media: Media; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={media.path}
      alt={alt}
      width={media.width}
      height={media.height}
      loading="lazy"
      decoding="async"
      className={cn("size-full object-contain", className)}
    />
  );
}
