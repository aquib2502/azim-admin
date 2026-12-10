import { apiErrorOf } from "@/lib/errors";

/**
 * True when the API refused a save because something unique is taken (a colour's name, a category's
 * web address). The same CONFLICT code also covers "reload and try again", which says so itself.
 */
export function isDuplicate(error: unknown): boolean {
  const body = apiErrorOf(error);
  return body?.code === "CONFLICT" && /already exists/i.test(body.message);
}
