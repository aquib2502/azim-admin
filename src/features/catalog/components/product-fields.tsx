"use client";

import { XIcon } from "lucide-react";
import { useState, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MAX_TAGS } from "../product-values";

/** Words customers search for. Enter or a comma adds one; each is at most 50 characters. */
export function TagsInput({
  id,
  value,
  onChange,
  inputRef,
  invalid,
  describedBy,
}: {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const add = (text: string) => {
    const tags = text
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!tags.length) return;
    const tooLong = tags.find((tag) => tag.length > 50);
    if (tooLong) return setProblem("A tag can have at most 50 characters.");
    const next = [...value];
    for (const tag of tags) {
      if (!next.some((other) => other.toLowerCase() === tag.toLowerCase())) next.push(tag);
    }
    if (next.length > MAX_TAGS) return setProblem(`A product can have at most ${MAX_TAGS} tags.`);
    setProblem(null);
    onChange(next);
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Tags">
          {value.map((tag) => (
            <li key={tag} className="flex h-8 items-center gap-1 rounded-md border bg-muted/50 pr-0.5 pl-2.5 text-sm">
              {tag}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove the tag ${tag}`}
                onClick={() => onChange(value.filter((other) => other !== tag))}
              >
                <XIcon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Input
        ref={inputRef}
        id={id}
        value={draft}
        onChange={(event) => {
          if (event.target.value.includes(",")) add(event.target.value);
          else setDraft(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            add(draft);
          } else if (event.key === "Backspace" && draft === "" && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
        autoComplete="off"
        aria-invalid={invalid || problem !== null}
        aria-describedby={describedBy}
        className="sm:max-w-sm"
      />
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}

/** A set of on/off choices drawn as bordered toggles, for the shop's product finder. */
export function ChoiceGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T[];
  onChange: (value: T[]) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value.includes(option.value);
          return (
            <label
              key={option.value}
              className={cn(
                "flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-sm transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50 md:h-8",
                on && "border-primary",
              )}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() =>
                  onChange(on ? value.filter((other) => other !== option.value) : [...value, option.value])
                }
                className="size-4 accent-primary"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
