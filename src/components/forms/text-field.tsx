"use client";

import { useId, type ComponentProps } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type TextFieldProps = Omit<ComponentProps<"input">, "name" | "id" | "rows"> & {
  name: string;
  label: string;
  help?: string;
  /** A textarea of this many rows. */
  rows?: number;
};

/** A labelled text field of the surrounding FormProvider, with its error beneath. */
export function TextField({ name, label, help, rows, className, autoComplete = "off", ...props }: TextFieldProps) {
  const id = useId();
  const { control } = useFormContext();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const shared = {
          ...field,
          id,
          autoComplete,
          "aria-invalid": fieldState.invalid,
          "aria-describedby": help ? `${id}-help` : undefined,
        };
        return (
          <Field data-invalid={fieldState.invalid} className={className}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {rows ? <Textarea {...shared} rows={rows} /> : <Input {...props} {...shared} />}
            {help && <FieldDescription id={`${id}-help`}>{help}</FieldDescription>}
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}
