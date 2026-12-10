"use client";

import { ArrowDownIcon, ArrowUpIcon, XIcon } from "lucide-react";
import { useId } from "react";
import { MediaPicker } from "@/components/media-picker/media-picker";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMediaQuery } from "@/features/media/api";
import { MediaImage } from "@/features/media/components/media-image";
import type { Colour, ImageDisplay } from "@/lib/types";
import { MAX_IMAGES, type ImageRow } from "../product-values";

export type ProductImagesProps = {
  value: ImageRow[];
  onChange: (value: ImageRow[]) => void;
  colours: Colour[];
  /** How a newly chosen picture is shown: the category's own choice. */
  defaultDisplay: ImageDisplay;
};

const DISPLAY: { value: ImageDisplay; label: string }[] = [
  { value: "cover", label: "Whole picture" },
  { value: "photo", label: "Fill the tile" },
];

/**
 * The product's pictures in the shop's order: the first is the main one. Each can belong to one
 * colour (shown when a customer picks it) and says how the shop frames it.
 */
export function ProductImages({ value, onChange, colours, defaultDisplay }: ProductImagesProps) {
  const id = useId();
  const { data, isFetching } = useGetMediaQuery(undefined, { skip: value.length === 0 });

  const choose = (ids: string[]) =>
    onChange(ids.map((mediaId) => value.find((image) => image.mediaId === mediaId) ?? { mediaId, colourId: null, display: defaultDisplay }));
  const update = (index: number, changes: Partial<ImageRow>) =>
    onChange(value.map((image, at) => (at === index ? { ...image, ...changes } : image)));
  const move = (index: number, delta: -1 | 1) => {
    const next = [...value];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {value.length > 0 && (
        <ol className="flex min-w-0 flex-col divide-y rounded-lg border">
          {value.map((image, index) => {
            const media = data?.find((item) => item.id === image.mediaId);
            const name = index === 0 ? "Main picture" : `Picture ${index + 1}`;
            return (
              <li key={image.mediaId} className="flex min-w-0 flex-wrap items-start gap-3 p-3 sm:flex-nowrap sm:items-center">
                <div className="size-16 shrink-0 overflow-hidden rounded-md border bg-muted">
                  {media ? (
                    <MediaImage media={media} alt="" />
                  ) : data && !isFetching ? (
                    <span className="flex size-full items-center justify-center p-1 text-center text-xs text-muted-foreground">
                      Not found
                    </span>
                  ) : (
                    <Skeleton className="size-full" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-medium">{name}</span>
                  <span className="truncate text-sm text-muted-foreground">{media?.alt || "No description"}</span>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:shrink-0">
                  <div className="flex min-w-0 flex-col gap-1 sm:w-40">
                    <label htmlFor={`${id}-${index}-colour`} className="text-xs text-muted-foreground">
                      Colour
                    </label>
                    <NativeSelect
                      id={`${id}-${index}-colour`}
                      value={image.colourId ?? ""}
                      onChange={(event) => update(index, { colourId: event.target.value || null })}
                    >
                      <option value="">Every colour</option>
                      {colours.map((colour) => (
                        <option key={colour.id} value={colour.id}>
                          {colour.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 sm:w-36">
                    <label htmlFor={`${id}-${index}-display`} className="text-xs text-muted-foreground">
                      Shown as
                    </label>
                    <NativeSelect
                      id={`${id}-${index}-display`}
                      value={image.display}
                      onChange={(event) => update(index, { display: event.target.value as ImageDisplay })}
                    >
                      {DISPLAY.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 sm:gap-1 sm:self-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Move ${name.toLowerCase()} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Move ${name.toLowerCase()} down`}
                    disabled={index === value.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${name.toLowerCase()}`}
                    onClick={() => onChange(value.filter((_, at) => at !== index))}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <MediaPicker
        multiple
        max={MAX_IMAGES}
        showChosen={false}
        label={value.length ? "Add or remove pictures" : "Choose pictures"}
        value={value.map((image) => image.mediaId)}
        onChange={choose}
      />
    </div>
  );
}
