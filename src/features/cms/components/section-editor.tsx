"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState, type ReactNode } from "react";
import { FormProvider, useForm, type FieldValues, type Resolver } from "react-hook-form";
import { ChangedElsewhere } from "@/components/forms/changed-elsewhere";
import { FormAlert } from "@/components/forms/form-alert";
import { SaveBar } from "@/components/forms/save-bar";
import { useUnsavedChanges } from "@/components/layout/leave-guard";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { useSavedCopy } from "@/hooks/use-saved-copy";
import { applyFieldErrors, errorCode, errorMessage, type FieldErrorTarget } from "@/lib/errors";
import { useFindExisting } from "../references";
import {
  dropMissing,
  formPath,
  referencedIds,
  sectionSchemas,
  toContent,
  toForm,
  type ContentOf,
  type FormValues,
  type SectionType,
} from "../section-values";
import { SECTION_FIELDS } from "./section-fields";

export type SectionEditorProps<T extends SectionType> = {
  /** The section as saved, or the empty content of a new one. */
  value: { type: T; content: ContentOf<T> };
  /**
   * Stores the content and returns what the form should hold next. Throws the API's error to have it
   * shown. `removed` says what was taken out first because it had been deleted.
   */
  onSave: (content: ContentOf<T>, removed: string[]) => Promise<ContentOf<T>>;
  /** More controls above the save bar. */
  children?: ReactNode;
};

/**
 * One editor for any section type. Before saving it asks which of the named products, categories and
 * pictures still exist, takes the deleted ones out and says so.
 */
export function SectionEditor<T extends SectionType>({ value, onSave, children }: SectionEditorProps<T>) {
  const type = value.type;
  const findExisting = useFindExisting();
  const initial = toForm(type, value.content) as FieldValues;
  const form = useForm<FieldValues>({
    resolver: zodResolver(sectionSchemas[type] as never) as unknown as Resolver<FieldValues>,
    defaultValues: initial,
  });
  const copy = useSavedCopy(form, initial);
  const { isDirty } = form.formState;
  useUnsavedChanges(isDirty);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  // Set at once, unlike state, so a double press saves once.
  const busy = useRef(false);
  const alerts = useRef<HTMLDivElement>(null);
  useResetOnHide(() => {
    setFormError(null);
    setRemoved([]);
  });
  const showAlerts = () => requestAnimationFrame(() => alerts.current?.scrollIntoView({ block: "nearest" }));
  const showFailure = (message: string | null) => {
    setFormError(message);
    if (message) showAlerts();
  };

  const failed = (error: unknown) => {
    if ((error as { status?: unknown } | null)?.status === 401) {
      return "You were logged out, so nothing was saved. Log in again, then press Save section again.";
    }
    if (errorCode(error) === "NOT_FOUND") return "This section has been deleted elsewhere, so it cannot be saved.";
    const target: FieldErrorTarget = {
      setError: (name: string, message) => form.setError(formPath(name), message),
      getValues: (name: string) => form.getValues(formPath(name)),
    };
    return applyFieldErrors(target, error);
  };

  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFormError(null);
    setRemoved([]);
    try {
      const typed = form.getValues() as FormValues[T];
      let cleaned: { values: FormValues[T]; notes: string[] };
      try {
        cleaned = dropMissing(type, typed, await findExisting(referencedIds(type, typed)));
      } catch (error) {
        return showFailure(errorMessage(error));
      }
      if (cleaned.notes.length) {
        form.reset(cleaned.values as FieldValues, { keepDefaultValues: true });
        setRemoved(cleaned.notes);
        showAlerts();
      }
      await form.handleSubmit(
        async (parsed) => {
          try {
            const stored = await onSave(toContent(type, parsed as FormValues[T]), cleaned.notes);
            copy.saved(toForm(type, stored) as FieldValues);
          } catch (error) {
            showFailure(failed(error));
          }
        },
        () => showFailure("Some fields need attention. They are marked above."),
      )();
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const Fields: () => ReactNode = SECTION_FIELDS[type];

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex max-w-3xl min-w-0 flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={saving} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">Section</legend>
          <Fields />
          {children}
        </fieldset>
        <div ref={alerts} className="flex scroll-mb-24 flex-col gap-3 empty:hidden">
          {copy.changedElsewhere && !saving && <ChangedElsewhere what="section" onLoad={copy.load} />}
          {removed.length > 0 && (
            <FormAlert tone="warning">
              {removed.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </FormAlert>
          )}
          {formError && <FormAlert>{formError}</FormAlert>}
        </div>
        <SaveBar dirty={isDirty} saving={saving} label="Save section" cancelHref="/home" />
      </form>
    </FormProvider>
  );
}
