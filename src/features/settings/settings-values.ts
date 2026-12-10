import { z } from "zod";
import type { Settings } from "@/lib/types";

/**
 * What the API will store for a typed WhatsApp number (backend settings/schema.ts): digits only,
 * with 91 put in front of an Indian number.
 */
export function whatsappDigits(typed: string): { digits: string } | { error: string } {
  if (typed.length > 40 || !/^[\d\s+().-]*$/.test(typed)) return { error: "Use digits only, with the country code" };
  const dialled = typed.replace(/\D/g, "");
  const complete = dialled.startsWith("00");
  const digits = complete ? dialled.slice(2) : dialled;
  if (digits.length < 10) return { error: "Needs at least 10 digits" };
  if (digits.length > 15) return { error: "Has too many digits" };
  if (complete) return { digits };
  if (digits.length === 10) {
    return digits.startsWith("0") ? { error: "A 10-digit number cannot start with 0" } : { digits: `91${digits}` };
  }
  if (digits.length === 11 && digits.startsWith("0")) return { digits: `91${digits.slice(1)}` };
  return { digits };
}

const optional = (max: number) => z.string().trim().max(max, `At most ${max} characters`);
const MAX_INT = 2_147_483_647;

export type SettingsValues = Omit<Settings, "defaultLowStockThreshold"> & { defaultLowStockThreshold: string };

export const settingsSchema = z.object({
  shopName: z.string().trim().min(1, "Required").max(100, "At most 100 characters"),
  tagline: optional(200),
  phone: optional(40),
  whatsappNumber: z.string().superRefine((value, ctx) => {
    const result = whatsappDigits(value);
    if ("error" in result) ctx.addIssue({ code: "custom", message: result.error });
  }),
  address: optional(500),
  openingHours: optional(500),
  footerBlurb: optional(1000),
  defaultLowStockThreshold: z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) <= MAX_INT, "A whole number, 0 or more"),
});

export const toSettingsValues = (settings: Settings): SettingsValues => ({
  ...settings,
  defaultLowStockThreshold: String(settings.defaultLowStockThreshold),
});

export const toSettings = (values: SettingsValues): Settings => ({
  ...values,
  defaultLowStockThreshold: Number(values.defaultLowStockThreshold),
});

export const MIN_PASSWORD = 12;
export const newPassword = z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`);

export const passwordSchema = z
  .object({ currentPassword: z.string().min(1, "Required"), newPassword, confirm: z.string() })
  .refine((values) => values.confirm === values.newPassword, { path: ["confirm"], message: "The two new passwords differ" });

export const accountSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: newPassword,
});
