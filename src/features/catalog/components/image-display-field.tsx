"use client";

import { useId } from "react";
import { MediaImage } from "@/features/media/components/media-image";
import type { ImageDisplay, Media } from "@/lib/types";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ImageDisplay; label: string; help: string }[] = [
  { value: "cover", label: "Whole picture", help: "All of it shows, with space around." },
  { value: "photo", label: "Fill the tile", help: "No space around; edges may be cut off." },
];

/** How the shop frames the picture. With a picture chosen, each choice shows what it would do. */
export function ImageDisplayField({
  value,
  onChange,
  picture,
}: {
  value: ImageDisplay;
  onChange: (value: ImageDisplay) => void;
  picture: Media | undefined;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">How the shop shows it</legend>
      <div className="grid max-w-md grid-cols-2 gap-3">
        {OPTIONS.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer flex-col gap-2 rounded-lg border p-2 transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              value === option.value && "border-primary ring-1 ring-primary",
            )}
          >
            {picture && (
              <span
                className={cn(
                  "block aspect-[4/3] overflow-hidden rounded-md bg-muted",
                  option.value === "cover" && "p-[8%]",
                )}
              >
                <MediaImage media={picture} alt="" className={option.value === "photo" ? "object-cover" : undefined} />
              </span>
            )}
            <span className="flex items-start gap-2">
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                aria-describedby={`${name}-${option.value}`}
                aria-label={option.label}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">{option.label}</span>
                <span id={`${name}-${option.value}`} className="text-xs text-muted-foreground">
                  {option.help}
                </span>
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
