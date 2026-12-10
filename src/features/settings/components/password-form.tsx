"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { applyFieldErrors } from "@/lib/errors";
import { useAppDispatch, useAppSelector } from "@/store";
import { settingsApi } from "../api";
import { MIN_PASSWORD, passwordSchema } from "../settings-values";

const EMPTY = { currentPassword: "", newPassword: "", confirm: "" };

/** Typed passwords live only in this form, and are cleared after use and when the screen is left. */
export function PasswordForm() {
  const dispatch = useAppDispatch();
  const email = useAppSelector((state) => state.auth.user?.email);
  const form = useForm({ resolver: zodResolver(passwordSchema), defaultValues: EMPTY });
  const { isSubmitting } = form.formState;
  const [formError, setFormError] = useState<string | null>(null);
  useResetOnHide(() => {
    form.reset(EMPTY);
    setFormError(null);
  });

  const submit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    setFormError(null);
    try {
      await dispatch(
        settingsApi.endpoints.changePassword.initiate({ currentPassword, newPassword }, { track: false }),
      ).unwrap();
      form.reset(EMPTY);
      toast("Password changed");
    } catch (error) {
      setFormError(applyFieldErrors(form, error));
      form.setValue("currentPassword", "");
    }
  });

  return (
    <FormProvider {...form}>
      <form noValidate className="flex max-w-sm min-w-0 flex-col gap-4" onSubmit={(event) => void submit(event)}>
        {/* Tells a password manager whose password this is. */}
        <input type="email" name="username" autoComplete="username" value={email ?? ""} readOnly hidden />
        <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-4">
          <legend className="sr-only">Change your password</legend>
          <TextField name="currentPassword" label="Current password" type="password" autoComplete="current-password" />
          <TextField
            name="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            help={`At least ${MIN_PASSWORD} characters.`}
          />
          <TextField name="confirm" label="New password again" type="password" autoComplete="new-password" />
        </fieldset>
        {formError && <FormAlert>{formError}</FormAlert>}
        <Button type="submit" className="sm:self-start" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
          Change password
        </Button>
      </form>
    </FormProvider>
  );
}
