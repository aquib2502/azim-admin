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
  hex: z.string().refine((text) => normaliseHex(text) !== null, "Tap a colour, or type a code like #1a2b3c."),
});
type Values = z.infer<typeof schema>;

/** Common shades, so nobody has to know a colour code. */
const PRESETS = [
  ["Black", "#111111"],
  ["White", "#ffffff"],
  ["Grey", "#8a8a8a"],
  ["Cream", "#f3ead3"],
  ["Beige", "#d8c3a5"],
  ["Brown", "#6f4a2f"],
  ["Maroon", "#6d1f2c"],
  ["Red", "#c62828"],
  ["Green", "#2e6b3f"],
  ["Olive", "#6b6b2a"],
  ["Sky blue", "#8ec5e8"],
  ["Blue", "#1f4e9c"],
  ["Navy", "#14233f"],
  ["Gold", "#c9a227"],
] as const;

/** The contents of the Add colour and Edit colour dialog. Mounted afresh for each opening. */
export function ColourForm({ colour, onClose }: { colour: Colour | null; onClose: (added?: Colour) => void }) {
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
      const added = colour ? undefined : await create(input).unwrap();
      toast("Colour saved");
      onClose(added);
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
        <DialogTitle>{colour ? "Edit colour" : "Add a colour"}</DialogTitle>
        <DialogDescription>Tap a colour below, or make your own. Customers see it with its name.</DialogDescription>
      </DialogHeader>
      {/* This dialog opens from inside the product form too: its submit must not save the product. */}
      <form
        onSubmit={(event) => {
          event.stopPropagation();
          void submit(event);
        }}
        noValidate
        className="flex flex-col gap-4"
      >
        <div role="group" aria-label="Common colours" className="flex flex-wrap gap-2">
          {PRESETS.map(([name, hex]) => (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={typed === hex}
              onClick={() => {
                form.setValue("hex", hex, { shouldValidate: true });
                // A name typed by hand is kept; one filled from a swatch follows the swatch.
                const current = form.getValues("name").trim();
                if (current === "" || PRESETS.some(([preset]) => preset === current)) {
                  form.setValue("name", name, { shouldValidate: true });
                }
              }}
              className="size-10 rounded-lg border border-input outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-3 aria-pressed:ring-primary"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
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
                <FieldLabel htmlFor={`${id}-hex`}>Exact shade</FieldLabel>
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
                <FieldDescription>Only if none of the colours above match: tap the square to choose.</FieldDescription>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </FieldGroup>
        {formError && <FormAlert>{formError}</FormAlert>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onClose()}>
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
