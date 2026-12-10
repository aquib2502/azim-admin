"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { EyeIcon, EyeOffIcon, Loader2Icon } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { applyFieldErrors, errorCode } from "@/lib/errors";
import type { Session } from "@/lib/types";
import { useLoginMutation } from "./api";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email").pipe(z.email("Enter a full email address")),
  password: z.string().min(1, "Enter your password"),
});
type Values = z.infer<typeof schema>;

export type LoginFormProps = {
  defaultEmail?: string;
  onSuccess: (session: Session) => void;
};

/** Email and password. Used by /login and by ReauthDialog. */
export function LoginForm({ defaultEmail = "", onSuccess }: LoginFormProps) {
  const id = useId();
  const [login, { isLoading }] = useLoginMutation();
  const [formError, setFormError] = useState<{ message: string; limited: boolean } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: defaultEmail, password: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await login(values);
    if ("data" in result && result.data) {
      // Nothing typed here outlives the login: Next may keep this screen alive after it is left.
      form.reset({ email: defaultEmail, password: "" });
      setShowPassword(false);
      onSuccess(result.data);
      return;
    }
    const message = applyFieldErrors(form, result.error);
    if (message) setFormError({ message, limited: errorCode(result.error) === "RATE_LIMITED" });
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FieldGroup className="gap-4">
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-email`}>Email</FieldLabel>
              <Input
                {...field}
                id={`${id}-email`}
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-password`}>Password</FieldLabel>
              <div className="relative">
                <Input
                  {...field}
                  id={`${id}-password`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  aria-invalid={fieldState.invalid}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-0 right-0 text-muted-foreground hover:bg-transparent"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
                </Button>
              </div>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
      </FieldGroup>

      {formError && (
        <FormAlert tone={formError.limited ? "warning" : "error"} icon={formError.limited ? "clock" : "alert"}>
          {formError.message}
        </FormAlert>
      )}

      <Button type="submit" disabled={isLoading} aria-busy={isLoading} className="w-full">
        {isLoading && <Loader2Icon className="animate-spin" aria-hidden />}
        Log in
      </Button>
    </form>
  );
}
