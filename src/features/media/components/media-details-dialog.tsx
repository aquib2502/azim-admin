"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { applyFieldErrors } from "@/lib/errors";
import type { Media } from "@/lib/types";
import { useDeleteMediaMutation, useUpdateMediaMutation } from "../api";
import { MediaImage } from "./media-image";

const schema = z.object({ alt: z.string().trim().max(300, "Use at most 300 characters") });
type Values = z.infer<typeof schema>;

/** One image: its description, and deleting it. Open while `media` is given. */
export function MediaDetailsDialog({ media, onClose }: { media: Media | undefined; onClose: () => void }) {
  return (
    <Dialog open={media !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {/* Keyed, so each image opens with its own description. */}
        {media && <Details key={media.id} media={media} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Details({ media, onClose }: { media: Media; onClose: () => void }) {
  const id = useId();
  const [update, { isLoading }] = useUpdateMediaMutation();
  const [remove] = useDeleteMediaMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { alt: media.alt } });

  const submit = form.handleSubmit(async ({ alt }) => {
    setFormError(null);
    try {
      await update({ id: media.id, alt }).unwrap();
      toast("Description saved");
      onClose();
    } catch (error) {
      setFormError(applyFieldErrors(form, error));
    }
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Image</DialogTitle>
        <DialogDescription>
          {media.width} × {media.height} pixels
        </DialogDescription>
      </DialogHeader>
      <div className="flex h-[min(32dvh,20rem)] shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted sm:h-[min(45dvh,20rem)]">
        <MediaImage media={media} />
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Controller
          name="alt"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-alt`}>Description</FieldLabel>
              <Textarea {...field} id={`${id}-alt`} rows={2} aria-invalid={fieldState.invalid} />
              <FieldDescription>
                What the picture shows, for customers who cannot see it. Also called alt text.
              </FieldDescription>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        {formError && <FormAlert>{formError}</FormAlert>}
        <DialogFooter className="sm:justify-between">
          <ConfirmButton
            type="button"
            className="text-destructive hover:text-destructive"
            title="Delete this image?"
            description="The file is removed for good. An image still shown in the shop cannot be deleted."
            onConfirm={async () => {
              await remove(media.id).unwrap();
              toast("Image deleted");
              onClose();
            }}
          >
            <Trash2Icon aria-hidden />
            Delete image
          </ConfirmButton>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} aria-busy={isLoading}>
              {isLoading && <Loader2Icon className="animate-spin" aria-hidden />}
              Save description
            </Button>
          </div>
        </DialogFooter>
      </form>
    </>
  );
}
