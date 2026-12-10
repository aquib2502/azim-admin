"use client";

import { CheckIcon, ImagePlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMediaQuery } from "@/features/media/api";
import { MediaGrid } from "@/features/media/components/media-grid";
import { MediaImage } from "@/features/media/components/media-image";
import {
  UploadButton,
  UploadFailures,
  useImageUpload,
  type ImageUpload,
} from "@/features/media/components/upload";
import { IMAGE_RULES } from "@/features/media/upload";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import type { Id } from "@/lib/types";
import { cn } from "@/lib/utils";

export type MediaPickerProps = {
  /** Several images; otherwise choosing one replaces the other. */
  multiple?: boolean;
  /** The most that can be chosen when `multiple`. */
  max?: number;
  /** Media ids, in the order they were chosen. */
  value: Id[];
  onChange: (value: Id[]) => void;
  /** Show the chosen images under the button (default). Off when the screen lists them itself. */
  showChosen?: boolean;
  /** The button's text; defaults to "Choose image(s)" or "Change image". */
  label?: string;
};

/**
 * The chosen images as thumbnails, and a dialog to browse the library or upload into it.
 * `onChange` is called when the dialog is confirmed or a thumbnail is removed.
 */
export function MediaPicker({ multiple = false, max, value, onChange, showChosen = true, label }: MediaPickerProps) {
  const [open, setOpen] = useState(false);
  const { data, isFetching } = useGetMediaQuery(undefined, { skip: value.length === 0 || !showChosen });
  useResetOnHide(() => setOpen(false));
  const noun = multiple ? "images" : "image";

  const limit = multiple ? (max ?? Infinity) : 1;
  /** An uploaded image is chosen if there is room; with a single image it takes the other's place. */
  const withUpload = (ids: Id[], id: Id) => {
    if (!multiple) return [id];
    return ids.length < limit && !ids.includes(id) ? [...ids, id] : ids;
  };
  // Here rather than in the dialog, so closing it does not lose a running upload or its failures.
  const [draft, setDraft] = useState(value);
  const upload = useImageUpload((media) => setDraft((ids) => withUpload(ids, media.id)));

  const changeOpen = (next: boolean) => {
    // Opens on `value`, plus what a batch that is still running has stored so far.
    if (next) setDraft(upload.progress ? upload.uploaded.reduce(withUpload, value) : value);
    setOpen(next);
  };

  return (
    <div className="flex flex-col items-start gap-3">
      {showChosen && value.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {value.map((id, index) => {
            const media = data?.find((item) => item.id === id);
            const name = media?.alt || `image ${index + 1}`;
            return (
              <li key={id} className="relative size-24">
                <div className="size-full overflow-hidden rounded-lg border bg-muted">
                  {media ? (
                    <MediaImage media={media} />
                  ) : data && !isFetching ? (
                    <span className="flex size-full items-center justify-center p-2 text-center text-xs text-muted-foreground">
                      Image not found
                    </span>
                  ) : (
                    <Skeleton className="size-full" />
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Remove ${name}`}
                  className="absolute -top-2 -right-2 rounded-full after:absolute after:-inset-1.5"
                  onClick={() => onChange(value.filter((other) => other !== id))}
                >
                  <XIcon aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline">
            <ImagePlusIcon aria-hidden />
            {label ?? (!multiple && value.length > 0 ? "Change image" : `Choose ${noun}`)}
          </Button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-3xl">
          <PickerBody
            multiple={multiple}
            max={max}
            draft={draft}
            setDraft={setDraft}
            upload={upload}
            onCancel={() => setOpen(false)}
            onDone={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

type PickerBodyProps = {
  multiple: boolean;
  max: number | undefined;
  draft: Id[];
  setDraft: (ids: Id[]) => void;
  upload: ImageUpload;
  onCancel: () => void;
  onDone: (value: Id[]) => void;
};

function PickerBody({ multiple, max, draft, setDraft, upload, onCancel, onDone }: PickerBodyProps) {
  const { data } = useGetMediaQuery();
  const limit = multiple ? (max ?? Infinity) : 1;
  // An id whose image has since been deleted does not count, and is not handed back.
  const chosen = data ? draft.filter((id) => data.some((media) => media.id === id)) : draft;
  const full = multiple && chosen.length >= limit;

  const toggle = (id: Id) => {
    if (chosen.includes(id)) return setDraft(chosen.filter((other) => other !== id));
    if (!multiple) return setDraft([id]);
    if (chosen.length < limit) setDraft([...chosen, id]);
  };

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>{multiple ? "Choose images" : "Choose an image"}</DialogTitle>
        <DialogDescription>{IMAGE_RULES}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col items-start gap-3">
        <UploadButton upload={upload} variant="outline" />
        <UploadFailures upload={upload} />
      </div>

      {/* The padding keeps focus and selection rings from being clipped. */}
      <div className="-m-1 min-h-0 flex-1 overflow-y-auto p-1">
        <MediaGrid className="grid-cols-3 sm:grid-cols-4 md:grid-cols-5">
          {(media) => {
            const index = chosen.indexOf(media.id);
            const selected = index >= 0;
            return (
              <button
                type="button"
                aria-label={media.alt || "Image with no description"}
                aria-pressed={selected}
                disabled={!selected && full}
                onClick={() => toggle(media.id)}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-lg border bg-muted outline-none transition-colors hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
                  selected && "border-primary ring-2 ring-primary hover:border-primary",
                )}
              >
                <MediaImage media={media} alt="" />
                {selected && (
                  <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                    {/* Numbered when order matters: it is the order they are handed back in. */}
                    {multiple ? index + 1 : <CheckIcon className="size-3.5" aria-hidden />}
                  </span>
                )}
              </button>
            );
          }}
        </MediaGrid>
      </div>

      <DialogFooter className="flex-col sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {full && max !== undefined
            ? `${chosen.length} of ${max} chosen. Remove one to choose another.`
            : multiple && max !== undefined
              ? `${chosen.length} of ${max} chosen`
              : `${chosen.length} chosen`}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={upload.progress !== null} onClick={() => onDone(chosen)}>
            Use selected
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}
