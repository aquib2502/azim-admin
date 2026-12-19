"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLinkIcon } from "lucide-react";
import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ChangedElsewhere } from "@/components/forms/changed-elsewhere";
import { FormAlert } from "@/components/forms/form-alert";
import { SaveBar } from "@/components/forms/save-bar";
import { TextField } from "@/components/forms/text-field";
import { useUnsavedChanges } from "@/components/layout/leave-guard";
import { Button } from "@/components/ui/button";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { useSavedCopy } from "@/hooks/use-saved-copy";
import { applyFieldErrors } from "@/lib/errors";
import type { Settings } from "@/lib/types";
import { useSaveSettingsMutation } from "../api";
import { settingsSchema, toSettings, toSettingsValues, type SettingsValues } from "../settings-values";

export function ShopForm({ settings }: { settings: Settings }) {
  const [save] = useSaveSettingsMutation();
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toSettingsValues(settings),
  });
  const copy = useSavedCopy(form, toSettingsValues(settings));
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedChanges(isDirty);
  const typed = useWatch({ control: form.control, name: "whatsappNumber" });
  const savedNumber = copy.base.whatsappNumber;
  const [formError, setFormError] = useState<string | null>(null);
  useResetOnHide(() => setFormError(null));

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const stored = await save(toSettings(values)).unwrap();
      copy.saved(toSettingsValues(stored));
      toast("Shop details saved");
    } catch (error) {
      setFormError(
        (error as { status?: unknown } | null)?.status === 401
          ? "You were logged out, so nothing was saved. Log in again, then press Save shop details again."
          : applyFieldErrors(form, error),
      );
    }
  });

  return (
    <FormProvider {...form}>
      <form noValidate className="flex min-w-0 flex-col gap-5" onSubmit={(event) => void submit(event)}>
        <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-5">
          <legend className="sr-only">Shop details</legend>
          <h3 className="text-sm font-semibold">Name</h3>
          <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
            <TextField name="shopName" label="Shop name" />
            <TextField name="tagline" label="Tagline" help="A short line under the shop name." />
          </div>
          <h3 className="border-t pt-5 text-sm font-semibold">How customers reach you</h3>
          <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
            <div className="flex min-w-0 flex-col gap-2">
              <TextField
                name="whatsappNumber"
                label="WhatsApp number"
                type="tel"
                help="Customers send their orders to this number. 10 digits is enough."
              />
              <Button asChild variant="outline" className="self-start">
                <a href={`https://wa.me/${savedNumber}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLinkIcon aria-hidden />
                  Test WhatsApp
                </a>
              </Button>
              {typed !== savedNumber && (
                <p className="text-sm text-muted-foreground">
                  The test opens the saved number, +{savedNumber}. Save first to test a new one.
                </p>
              )}
            </div>
            <TextField name="phone" label="Phone shown on the website" type="tel" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
            <TextField name="address" label="Address" rows={3} />
            <TextField name="openingHours" label="Opening hours" rows={3} />
          </div>
          <TextField name="footerBlurb" label="Words at the bottom of the website" rows={3} help="Shown at the foot of every page." />
          <h3 className="border-t pt-5 text-sm font-semibold">Stock warning</h3>
          <TextField
            name="defaultLowStockThreshold"
            label="Warn me when this many are left"
            inputMode="numeric"
            className="max-w-sm"
            help="An item with this many or fewer shows as running low. You can set a different number for one item on the Stock screen."
          />
        </fieldset>
        <div className="flex flex-col gap-3 empty:hidden">
          {copy.changedElsewhere && !isSubmitting && <ChangedElsewhere what="shop details" onLoad={copy.load} />}
          {formError && <FormAlert>{formError}</FormAlert>}
        </div>
        <SaveBar dirty={isDirty} saving={isSubmitting} label="Save shop details" />
      </form>
    </FormProvider>
  );
}
