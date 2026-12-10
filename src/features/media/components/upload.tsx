"use client";

import { Loader2Icon, UploadIcon, XIcon } from "lucide-react";
import { useRef, useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import type { Id, Media } from "@/lib/types";
import { useUploadMediaMutation } from "../api";
import { ACCEPTED_IMAGE_TYPES, checkImageFile, uploadErrorMessage } from "../upload";

type Failure = { name: string; message: string };

/**
 * Uploads files one after another, keeping the reason for each one that did not make it. Call it
 * from something that stays mounted: its progress and failures go with it.
 */
export function useImageUpload(onUploaded?: (media: Media) => void) {
  const [send] = useUploadMediaMutation();
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [failures, setFailures] = useState<Failure[]>([]);
  /** Ids stored by the latest batch. */
  const [uploaded, setUploaded] = useState<Id[]>([]);
  const busy = useRef(false);

  const upload = async (files: File[]) => {
    if (busy.current || files.length === 0) return;
    busy.current = true;
    setFailures([]);
    setUploaded([]);
    let done = 0;
    for (const [index, file] of files.entries()) {
      setProgress({ current: index + 1, total: files.length });
      let message = checkImageFile(file);
      if (!message) {
        try {
          // Sent on its own line: inside `onUploaded?.(…)` it would be skipped when there is no callback.
          const media = await send(file).unwrap();
          setUploaded((ids) => [...ids, media.id]);
          onUploaded?.(media);
          done += 1;
        } catch (error) {
          message = uploadErrorMessage(error);
        }
      }
      if (message) setFailures((list) => [...list, { name: file.name, message }]);
    }
    busy.current = false;
    setProgress(null);
    if (done > 0) toast(done === 1 ? "Image uploaded" : `${done} images uploaded`);
  };

  return { upload, progress, failures, uploaded, dismiss: () => setFailures([]) };
}

export type ImageUpload = ReturnType<typeof useImageUpload>;

export function UploadButton({ upload, variant }: { upload: ImageUpload; variant?: ComponentProps<typeof Button>["variant"] }) {
  const input = useRef<HTMLInputElement>(null);
  const { progress } = upload;

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        aria-label="Image files"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          // Cleared so choosing the same file again still counts.
          event.target.value = "";
          void upload.upload(files);
        }}
      />
      <Button
        type="button"
        variant={variant}
        disabled={progress !== null}
        aria-busy={progress !== null}
        onClick={() => input.current?.click()}
      >
        {progress ? <Loader2Icon className="animate-spin" aria-hidden /> : <UploadIcon aria-hidden />}
        {progress
          ? progress.total > 1
            ? `Uploading ${progress.current} of ${progress.total}`
            : "Uploading"
          : "Upload images"}
      </Button>
    </>
  );
}

export function UploadFailures({ upload }: { upload: ImageUpload }) {
  if (upload.failures.length === 0) return null;
  return (
    <div className="flex items-start gap-2">
      <FormAlert className="min-w-0 flex-1">
        <p className="font-medium">
          {upload.failures.length === 1 ? "One file was not uploaded" : `${upload.failures.length} files were not uploaded`}
        </p>
        <ul className="mt-1 space-y-1">
          {upload.failures.map((failure, index) => (
            <li key={index} className="break-words">
              <span className="font-medium">{failure.name}</span>: {failure.message}
            </li>
          ))}
        </ul>
      </FormAlert>
      <Button type="button" variant="ghost" size="icon" aria-label="Dismiss upload errors" onClick={upload.dismiss}>
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}
