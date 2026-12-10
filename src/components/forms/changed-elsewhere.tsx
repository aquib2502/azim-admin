import { FormAlert } from "@/components/forms/form-alert";
import { ConfirmButton } from "@/components/layout/confirm-button";

/** `what` names the record: "section", "page". */
export function ChangedElsewhere({ what, onLoad }: { what: string; onLoad: () => void }) {
  return (
    <FormAlert tone="warning">
      <div className="flex flex-col items-start gap-3">
        <p>
          The {what} was changed somewhere else after you opened it. Your typing is still here, and saving replaces that
          change with it.
        </p>
        <ConfirmButton
          type="button"
          variant="outline"
          className="text-foreground"
          title="Discard your changes?"
          description="The form is filled again from the saved copy. What you typed since you last saved is lost."
          confirmLabel="Discard my changes"
          onConfirm={onLoad}
        >
          Load the saved copy
        </ConfirmButton>
      </div>
    </FormAlert>
  );
}
