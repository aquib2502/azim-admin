"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { applyFieldErrors } from "@/lib/errors";
import type { Colour } from "@/lib/types";
import { useCreateColourMutation, useUpdateColourMutation } from "../api";
import { normaliseHex } from "../colour";
import { isDuplicate } from "../duplicate";
import { ColourSwatch } from "./colour-swatch";

const schema = z.object({
  name: z.string().trim().min(1, "Enter the name").max(100, "Use at most 100 characters"),
  hex: z.string().refine((text) => normaliseHex(text) !== null, "Use six digits, like #1a2b3c."),
});
type Values = z.infer<typeof schema>;

/** The contents of the New colour and Edit colour dialog. Mounted afresh for each opening. */
export function ColourForm({ colour, onClose }: { colour: Colour | null; onClose: () => void }) {
  const id = useId();
  const [create, creating] = useCreateColourMutation();
  const [update, updating] = useUpdateColourMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: colour?.name ?? "", hex: colour?.hex ?? "" },
  });
  const typed = normaliseHex(useWatch({ control: form.control, name: "hex" }));
  const saving = creating.isLoading || updating.isLoading;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const input = { name: values.name, hex: normaliseHex(values.hex)! };
    try {
      if (colour) await update({ id: colour.id, changes: input }).unwrap();
      else await create(input).unwrap();
      toast("Colour saved");
      onClose();
    } catch (error) {
      // The only unique thing about a colour is its name.
      if (isDuplicate(error)) {
        form.setError("name", { type: "server", message: "There is already a colour with this name." });
      } else {
        setFormError(applyFieldErrors(form, error));
      }
    }
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>{colour ? "Edit colour" : "New colour"}</DialogTitle>
        <DialogDescription>Customers see the name and the swatch.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FieldGroup className="gap-4">
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
                <Input {...field} id={`${id}-name`} autoComplete="off" aria-invalid={fieldState.invalid} />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            name="hex"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={`${id}-hex`}>Colour code</FieldLabel>
                <div className="flex items-center gap-2">
                  {/* The swatch is the button for the device's own colour chooser, laid over it. */}
                  <span className="relative size-10 shrink-0 md:size-8">
                    <ColourSwatch hex={typed ?? "transparent"} className="size-full rounded-lg" />
                    <input
                      type="color"
                      aria-label="Pick the colour"
                      value={typed ?? "#000000"}
                      onChange={(event) => form.setValue("hex", event.target.value, { shouldValidate: true })}
                      className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 rounded-lg peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
                    />
                  </span>
                  <Input
                    {...field}
                    id={`${id}-hex`}
                    placeholder="#1a2b3c"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="font-mono"
                    aria-invalid={fieldState.invalid}
                  />
                </div>
                <FieldDescription>Tap the square to pick, or type the code.</FieldDescription>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </FieldGroup>
        {formError && <FormAlert>{formError}</FormAlert>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} aria-busy={saving}>
            {saving && <Loader2Icon className="animate-spin" aria-hidden />}
            {colour ? "Save colour" : "Add colour"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
