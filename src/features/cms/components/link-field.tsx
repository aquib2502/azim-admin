"use client";

import { useId, useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { TextField } from "@/components/forms/text-field";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useGetCategoriesQuery } from "@/features/catalog/api";
import { useGetPagesQuery } from "../api";
import { buildHref, parseHref, type LinkKind } from "../link";
import { PAGES } from "../page-slugs";

const CHOICES: { value: LinkKind; label: string }[] = [
  { value: "all", label: "All products" },
  { value: "category", label: "A category" },
  { value: "search", label: "A search" },
  { value: "page", label: "A page" },
  { value: "other", label: "Another link" },
];

type DestinationProps = {
  value: string;
  onChange: (href: string) => void;
  error?: { message?: string };
  inputRef: (element: HTMLSelectElement | null) => void;
};

/** Where a button goes: chosen from lists, or typed by anyone who has an address. */
function Destination({ value, onChange, error, inputRef }: DestinationProps) {
  const id = useId();
  const [chosen, setChosen] = useState<LinkKind | null>(null);
  const parsed = parseHref(value);
  // The choice made here (or by typing) holds while the link is unfinished or free; otherwise the link says what it is.
  const kind = chosen && (chosen === "other" || value === "" || parsed.kind === chosen) ? chosen : parsed.kind;
  const part = parsed.kind === kind ? parsed.value : "";
  const categories = useGetCategoriesQuery(undefined, { skip: kind !== "category" });
  const pages = useGetPagesQuery(undefined, { skip: kind !== "page" });
  const invalid = error !== undefined;
  const onlyChoice = kind === "none" || kind === "all";

  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:items-start">
      <Field data-invalid={invalid && onlyChoice}>
        <FieldLabel htmlFor={`${id}-kind`}>Goes to</FieldLabel>
        <NativeSelect
          ref={inputRef}
          id={`${id}-kind`}
          value={kind}
          aria-invalid={invalid}
          onChange={(event) => {
            const next = event.target.value as LinkKind;
            setChosen(next);
            onChange(next === "other" ? value : buildHref(next, ""));
          }}
        >
          <option value="none" disabled>
            Choose where it goes
          </option>
          {CHOICES.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </NativeSelect>
        {onlyChoice && <FieldError errors={[error]} />}
      </Field>

      {kind === "category" && (
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor={`${id}-category`}>Category</FieldLabel>
          <NativeSelect
            id={`${id}-category`}
            value={part}
            aria-invalid={invalid}
            onChange={(event) => onChange(buildHref(kind, event.target.value))}
          >
            <option value="" disabled>
              {categories.data ? "Choose a category" : "Loading…"}
            </option>
            {part && categories.data && !categories.data.some((item) => item.slug === part) && (
              <option value={part}>No category called “{part}” now</option>
            )}
            {categories.data?.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
                {item.active ? "" : " (switched off)"}
              </option>
            ))}
          </NativeSelect>
          <FieldError errors={[error]} />
        </Field>
      )}
      {kind === "page" && (
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor={`${id}-page`}>Page</FieldLabel>
          <NativeSelect
            id={`${id}-page`}
            value={part}
            aria-invalid={invalid}
            onChange={(event) => onChange(buildHref(kind, event.target.value))}
          >
            <option value="" disabled>
              Choose a page
            </option>
            {PAGES.map((page) => (
              <option key={page.slug} value={page.slug}>
                {page.name}
                {pages.data?.find((item) => item.slug === page.slug)?.active === false ? " (not on the website yet)" : ""}
              </option>
            ))}
          </NativeSelect>
          <FieldError errors={[error]} />
        </Field>
      )}
      {(kind === "search" || kind === "other") && (
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor={`${id}-text`}>{kind === "search" ? "Search for" : "Link"}</FieldLabel>
          <Input
            id={`${id}-text`}
            value={kind === "search" ? part : value}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={invalid}
            onChange={(event) => {
              // Pinned, or an address that passes "/products" or "/about" on the way would swap this input away.
              setChosen(kind);
              onChange(buildHref(kind, event.target.value));
            }}
          />
          {kind === "other" && (
            <FieldDescription>Starts with / (a place on this website), https://, tel: or mailto:</FieldDescription>
          )}
          <FieldError errors={[error]} />
        </Field>
      )}
    </div>
  );
}

/** A button's words and where it goes, held at `name.label` and `name.href`. */
export function LinkField({ name, legend }: { name: string; legend: string }) {
  const { control } = useFormContext();
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-3 text-sm font-semibold">{legend}</legend>
      <TextField name={`${name}.label`} label="Button text" className="sm:max-w-[calc(50%-0.5rem)]" />
      <Controller
        name={`${name}.href`}
        control={control}
        render={({ field, fieldState }) => (
          <Destination value={field.value} onChange={field.onChange} error={fieldState.error} inputRef={field.ref} />
        )}
      />
    </fieldset>
  );
}
