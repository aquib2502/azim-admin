import type { ApiError, ErrorCode } from "./types";

const FALLBACK = "Something went wrong. Try again.";

type FetchError = { status: number | string; data?: unknown; error?: string; originalStatus?: number };

function isFetchError(error: unknown): error is FetchError {
  return typeof error === "object" && error !== null && "status" in error;
}

function isApiErrorBody(data: unknown): data is ApiError {
  const inner = (data as ApiError | null)?.error;
  return typeof inner === "object" && inner !== null && typeof inner.code === "string" && typeof inner.message === "string";
}

/** The `{ error: { code, message, fields } }` body of an API error, if this is one. */
export function apiErrorOf(error: unknown): ApiError["error"] | null {
  return isFetchError(error) && isApiErrorBody(error.data) ? error.data.error : null;
}

/** The error code of an API error, if this is one. */
export function errorCode(error: unknown): ErrorCode | null {
  return apiErrorOf(error)?.code ?? null;
}

/** One sentence for the admin, from anything a request or a handler can throw. */
export function errorMessage(error: unknown): string {
  const body = apiErrorOf(error);
  if (body) {
    if (body.code === "INTERNAL") return "Something went wrong on the server. Try again in a moment.";
    if (body.code === "VALIDATION" && body.message === "Invalid input" && body.fields) {
      return body.fields[""] ?? "Some fields need attention.";
    }
    return body.message;
  }

  if (isFetchError(error)) {
    switch (error.status) {
      case "FETCH_ERROR":
        return "Cannot reach the server. Check the connection and try again.";
      case "TIMEOUT_ERROR":
        return "The server took too long to answer. Try again.";
      case "PARSING_ERROR":
        return "The server did not answer properly. Try again in a moment.";
    }
    if (typeof error.status === "number" && error.status >= 500) {
      return "Something went wrong on the server. Try again in a moment.";
    }
  }

  if (error instanceof Error && error.message) return error.message;
  const message = (error as { message?: unknown } | null | undefined)?.message;
  if (typeof message === "string" && message) return message;
  return FALLBACK;
}

/** What applyFieldErrors needs from a React Hook Form `useForm()` result. */
export type FieldErrorTarget = {
  // Loose on purpose: field paths come from the server as strings.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setError: (name: any, error: { type: string; message: string }) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getValues: (name: any) => unknown;
};

/**
 * Puts each `fields` message of an API error beside its form field (`form.setError(path)`).
 * Returns the message for the whole form, or null when every message found its field:
 * `fields[""]`, messages for fields the form does not hold, or the error's general message.
 * A field counts as held when `getValues(path)` is not undefined, so give every field a default value.
 */
export function applyFieldErrors(form: FieldErrorTarget, error: unknown): string | null {
  const fields = apiErrorOf(error)?.fields;
  if (!fields || Object.keys(fields).length === 0) return errorMessage(error);

  const leftOver: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    if (path !== "" && form.getValues(path) !== undefined) {
      form.setError(path, { type: "server", message });
    } else {
      leftOver.push(message);
    }
  }
  return leftOver.length > 0 ? leftOver.join(" ") : null;
}
