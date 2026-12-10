import { useEffect, useRef, useState } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

/**
 * Keeps a form in step with the saved copy it edits, for records without a version number. A newer
 * copy replaces an untouched form at once; with typing in the form it is only reported, so nothing
 * typed is lost and the admin decides.
 */
export function useSavedCopy<V extends FieldValues>(form: UseFormReturn<V>, incoming: V) {
  const json = JSON.stringify(incoming);
  const { isDirty } = form.formState;
  const [base, setBase] = useState(json);
  const [newer, setNewer] = useState<string | null>(null);
  const last = useRef(json);

  useEffect(() => {
    if (json === last.current) return;
    last.current = json;
    // The form's values live in React Hook Form's store, so they and `base` move on together here.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (json === base) return setNewer(null);
    if (isDirty) return setNewer(json);
    form.reset(JSON.parse(json) as V);
    setBase(json);
    setNewer(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [json, base, isDirty, form]);

  const take = (next: string) => {
    form.reset(JSON.parse(next) as V);
    setBase(next);
    setNewer(null);
  };

  return {
    /** The copy last known to be saved. */
    base: JSON.parse(base) as V,
    changedElsewhere: newer !== null,
    /** After this form's own save: `values` is what was stored. */
    saved: (values: V) => take(JSON.stringify(values)),
    /** Throws away what was typed for the newer copy. */
    load: () => {
      if (newer !== null) take(newer);
    },
  };
}
