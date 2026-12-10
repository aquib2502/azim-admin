"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftIcon, ExternalLinkIcon, RotateCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ChangedElsewhere } from "@/components/forms/changed-elsewhere";
import { FormAlert } from "@/components/forms/form-alert";
import { SaveBar } from "@/components/forms/save-bar";
import { TextField } from "@/components/forms/text-field";
import { ContentSkeleton } from "@/components/layout/content-skeleton";
import { GuardedLink, useUnsavedChanges } from "@/components/layout/leave-guard";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useResetOnHide } from "@/hooks/use-reset-on-hide";
import { useSavedCopy } from "@/hooks/use-saved-copy";
import { applyFieldErrors, errorMessage } from "@/lib/errors";
import { STORE_URL } from "@/lib/store-url";
import type { Page, PageSlug } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useGetPagesQuery, useSavePageMutation } from "../api";
import { pageName } from "../page-slugs";
import { MarkdownPreview } from "./markdown-preview";

const schema = z
  .object({
    title: z.string().trim().min(1, "Required").max(200, "At most 200 characters"),
    body: z.string().max(100_000, "At most 100,000 characters"),
    active: z.boolean(),
  })
  .superRefine(({ body, active }, ctx) => {
    if (active && !body.trim()) {
      ctx.addIssue({ code: "custom", path: ["body"], message: "Write the page before showing it on the website" });
    }
  });

type Values = z.infer<typeof schema>;
const valuesOf = ({ title, body, active }: Page): Values => ({ title, body, active });

export function PageForm({ page }: { page: Page }) {
  const id = useId();
  const [save] = useSavePageMutation();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: valuesOf(page) });
  const copy = useSavedCopy(form, valuesOf(page));
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedChanges(isDirty);
  const body = useWatch({ control: form.control, name: "body" });
  const [view, setView] = useState<"write" | "preview">("write");
  const [formError, setFormError] = useState<string | null>(null);
  useResetOnHide(() => setFormError(null));

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save({ slug: page.slug, ...values }).unwrap();
      copy.saved(valuesOf(saved));
      toast(`${pageName(page.slug)} page saved`);
    } catch (error) {
      setFormError(
        (error as { status?: unknown } | null)?.status === 401
          ? "You were logged out, so nothing was saved. Log in again, then press Save page again."
          : applyFieldErrors(form, error),
      );
    }
  });

  return (
    <FormProvider {...form}>
      <form noValidate className="flex min-w-0 flex-col gap-6" onSubmit={(event) => void submit(event)}>
        <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-5">
          <legend className="sr-only">Page</legend>
          <TextField name="title" label="Page title" className="max-w-md" />
          <Controller
            name="active"
            control={form.control}
            render={({ field }) => (
              <div className="flex items-start gap-3">
                <Switch
                  ref={field.ref}
                  id={`${id}-active`}
                  className="mt-0.5"
                  checked={field.value}
                  // An empty page cannot be switched on; one already on can still be switched off.
                  disabled={!body.trim() && !field.value}
                  onCheckedChange={field.onChange}
                />
                <div className="flex flex-col gap-0.5">
                  <label htmlFor={`${id}-active`} className="text-sm font-medium">
                    Show on the website
                  </label>
                  {!body.trim() && <p className="text-sm text-muted-foreground">Write the page first.</p>}
                </div>
              </div>
            )}
          />

          {/* Side by side from large screens; one at a time below. */}
          <div className="flex gap-1 lg:hidden" role="group" aria-label="Write or preview">
            {(["write", "preview"] as const).map((option) => (
              <Button
                key={option}
                type="button"
                variant={view === option ? "secondary" : "ghost"}
                aria-pressed={view === option}
                onClick={() => setView(option)}
              >
                {option === "write" ? "Write" : "Preview"}
              </Button>
            ))}
          </div>
          <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start">
            <Controller
              name="body"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className={cn(view === "preview" && "hidden lg:flex")}>
                  <FieldLabel htmlFor={`${id}-body`}>Page text</FieldLabel>
                  <Textarea
                    {...field}
                    id={`${id}-body`}
                    rows={18}
                    className="field-sizing-fixed resize-y"
                    aria-invalid={fieldState.invalid}
                    aria-describedby={`${id}-body-help`}
                  />
                  <FieldDescription id={`${id}-body-help`}>
                    Leave an empty line between paragraphs. Start a line with ## for a heading or - for a list. Write
                    **bold**, and a link as [words](https://address).
                  </FieldDescription>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <section
              aria-labelledby={`${id}-preview`}
              className={cn("flex min-w-0 flex-col gap-2", view === "write" && "hidden lg:flex")}
            >
              <h2 id={`${id}-preview`} className="text-sm font-medium">
                Preview
              </h2>
              <div className="min-h-40 min-w-0 rounded-lg border p-4">
                {body.trim() ? (
                  <MarkdownPreview>{body}</MarkdownPreview>
                ) : (
                  <p className="text-sm text-muted-foreground">Nothing written yet.</p>
                )}
              </div>
            </section>
          </div>
        </fieldset>
        <div className="flex flex-col gap-3 empty:hidden">
          {copy.changedElsewhere && !isSubmitting && <ChangedElsewhere what="page" onLoad={copy.load} />}
          {formError && <FormAlert>{formError}</FormAlert>}
        </div>
        <SaveBar dirty={isDirty} saving={isSubmitting} label="Save page" cancelHref="/pages" />
      </form>
    </FormProvider>
  );
}

function BackLink() {
  return (
    <GuardedLink
      href="/pages"
      className="mb-2 inline-flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-4" aria-hidden />
      Pages
    </GuardedLink>
  );
}

/** /pages/[slug]. Keyed by `bfcacheId`, like the other editors. */
export function PageEditor({ slug }: { slug: PageSlug }) {
  const { bfcacheId } = useRouter();
  return <PageScreen key={`${slug}-${bfcacheId}`} slug={slug} />;
}

function PageScreen({ slug }: { slug: PageSlug }) {
  const [opened] = useState(() => Date.now());
  const query = useGetPagesQuery(undefined, { refetchOnMountOrArgChange: true });
  const fresh = query.data !== undefined && (query.fulfilledTimeStamp ?? 0) >= opened;
  const found = query.data?.find((page) => page.slug === slug);
  // Once shown the form stays: a cache dropped while the screen was hidden must not unmount the draft.
  const [shown, setShown] = useState<Page | null>(null);
  // Kept at the latest copy, so falling back to it never puts an older one into a clean form.
  if (found && found !== shown && (shown !== null || fresh)) setShown(found);
  const page = found ?? shown;

  return (
    <>
      <BackLink />
      <PageHeader
        title={`${pageName(slug)} page`}
        actions={
          shown && page?.active ? (
            <Button asChild variant="outline">
              <a href={`${STORE_URL}/${slug}`} target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon aria-hidden />
                View page
              </a>
            </Button>
          ) : undefined
        }
      />
      {shown && page ? (
        <PageForm page={page} />
      ) : query.isError && !query.isFetching ? (
        <div className="flex flex-col items-start gap-3">
          <FormAlert>{errorMessage(query.error)}</FormAlert>
          <Button variant="outline" onClick={() => void query.refetch()}>
            <RotateCwIcon aria-hidden />
            Try again
          </Button>
        </div>
      ) : (
        <ContentSkeleton />
      )}
    </>
  );
}
