"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useId, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/data-table/data-table";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { Button } from "@/components/ui/button";
import { isDuplicate } from "@/features/catalog/duplicate";
import { useClientPage } from "@/hooks/use-client-page";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { applyFieldErrors } from "@/lib/errors";
import type { AdminUser } from "@/lib/types";
import { useAppDispatch, useAppSelector } from "@/store";
import { settingsApi, useDeleteUserMutation, useGetUsersQuery } from "../api";
import { accountSchema, MIN_PASSWORD } from "../settings-values";

const EMPTY = { email: "", password: "" };

export function AdminAccounts() {
  const me = useAppSelector((state) => state.auth.user?.id);
  const { data, error, isLoading, refetch } = useGetUsersQuery();
  const [remove] = useDeleteUserMutation();
  const { rows, total, page, pageSize, setPage } = useClientPage(data, 20);

  const columns: Column<AdminUser>[] = [
    {
      key: "email",
      header: "Email",
      className: "w-full whitespace-normal break-all",
      cell: (user) => <span className="py-1">{user.email}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (user) =>
        user.id === me ? (
          <span className="text-sm text-muted-foreground">You</span>
        ) : (
          <ConfirmButton
            variant="ghost"
            size="icon"
            aria-label={`Delete ${user.email}`}
            title={`Delete the account ${user.email}?`}
            description="They are logged out and can no longer get in. An account that has changed stock cannot be deleted."
            onConfirm={async () => {
              await remove(user.id).unwrap();
              toast("Account deleted");
            }}
          >
            <Trash2Icon aria-hidden />
          </ConfirmButton>
        ),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <DataTable
        caption="Admin accounts"
        columns={columns}
        data={rows}
        getRowId={(user) => user.id}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        emptyMessage="No accounts to show."
      />
      <AddAccount />
    </div>
  );
}

function AddAccount() {
  const id = useId();
  const dispatch = useAppDispatch();
  const form = useForm({ resolver: zodResolver(accountSchema), defaultValues: EMPTY });
  const { isSubmitting } = form.formState;
  const [visible, setVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  useResetOnHide(() => {
    form.reset(EMPTY);
    setVisible(false);
    setFormError(null);
  });

  const submit = form.handleSubmit(async (account) => {
    setFormError(null);
    try {
      // `track: false`: the password is not kept in the store.
      const user = await dispatch(settingsApi.endpoints.createUser.initiate(account, { track: false })).unwrap();
      form.reset(EMPTY);
      setVisible(false);
      toast(`Account added for ${user.email}`);
    } catch (error) {
      if (isDuplicate(error)) form.setError("email", { message: "An account with this email already exists." });
      else setFormError(applyFieldErrors(form, error));
    }
  });

  return (
    <FormProvider {...form}>
      <form noValidate className="flex max-w-sm min-w-0 flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold">Add an account</h3>
          <p className="text-sm text-muted-foreground">
            Everyone with an account can change everything here. Give them the password yourself; no email is sent.
          </p>
        </div>
        <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-4">
          <legend className="sr-only">New account</legend>
          <TextField name="email" label="Email" type="email" autoCapitalize="none" />
          <TextField
            name="password"
            label="Their password"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            help={`At least ${MIN_PASSWORD} characters.`}
          />
          <label htmlFor={`${id}-show`} className="flex min-h-8 items-center gap-2 text-sm">
            <input
              id={`${id}-show`}
              type="checkbox"
              className="size-4 accent-primary"
              checked={visible}
              onChange={(event) => setVisible(event.target.checked)}
            />
            Show the password
          </label>
        </fieldset>
        {formError && <FormAlert>{formError}</FormAlert>}
        <Button type="submit" variant="outline" className="sm:self-start" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
          Add account
        </Button>
      </form>
    </FormProvider>
  );
}
