import { describe, expect, it, vi } from "vitest";
import { applyFieldErrors, errorMessage } from "./errors";

const apiError = (status: number, code: string, message: string, fields?: Record<string, string>) => ({
  status,
  data: { error: { code, message, fields } },
});

describe("errorMessage", () => {
  it("uses the server's own words", () => {
    expect(errorMessage(apiError(409, "IN_USE", "This colour is used by 3 products"))).toBe(
      "This colour is used by 3 products",
    );
  });

  it("explains the login rate limit plainly", () => {
    expect(errorMessage(apiError(429, "RATE_LIMITED", "Too many failed logins. Try again in 15 minutes"))).toBe(
      "Too many failed logins. Try again in 15 minutes",
    );
  });

  it("says when the server cannot be reached", () => {
    expect(errorMessage({ status: "FETCH_ERROR", error: "TypeError: Failed to fetch" })).toBe(
      "Cannot reach the server. Check the connection and try again.",
    );
  });

  it("does not show raw HTML from a failed proxy", () => {
    expect(errorMessage({ status: "PARSING_ERROR", originalStatus: 502, data: "<html>", error: "SyntaxError" })).toBe(
      "The server did not answer properly. Try again in a moment.",
    );
  });

  it("turns INTERNAL into a calm message", () => {
    expect(errorMessage(apiError(500, "INTERNAL", "Something went wrong"))).toBe(
      "Something went wrong on the server. Try again in a moment.",
    );
  });

  it("points at the fields when validation failed", () => {
    expect(errorMessage(apiError(400, "VALIDATION", "Invalid input", { name: "Required" }))).toBe(
      "Some fields need attention.",
    );
  });

  it("reads Error objects and falls back for anything else", () => {
    expect(errorMessage(new Error("Boom"))).toBe("Boom");
    expect(errorMessage({ message: "Serialized" })).toBe("Serialized");
    expect(errorMessage(undefined)).toBe("Something went wrong. Try again.");
  });
});

describe("applyFieldErrors", () => {
  const fakeForm = (values: Record<string, unknown>) => ({
    setError: vi.fn(),
    getValues: (path: string) =>
      path.split(".").reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], values),
  });

  it("puts each message beside its field", () => {
    const form = fakeForm({ title: "", variants: [{ pricePaise: 1 }] });
    const error = apiError(400, "VALIDATION", "Invalid input", {
      title: "Required",
      "variants.0.pricePaise": "Must be positive",
    });

    const formMessage = applyFieldErrors(form, error);

    expect(form.setError).toHaveBeenCalledWith("title", { type: "server", message: "Required" });
    expect(form.setError).toHaveBeenCalledWith("variants.0.pricePaise", { type: "server", message: "Must be positive" });
    expect(formMessage).toBeNull();
  });

  it("returns fields[\"\"] as the message for the whole form", () => {
    const form = fakeForm({ password: "" });
    const error = apiError(400, "VALIDATION", "Invalid input", { "": "Choose at least one size" });

    expect(applyFieldErrors(form, error)).toBe("Choose at least one size");
    expect(form.setError).not.toHaveBeenCalled();
  });

  it("folds errors for fields the form does not have into the form message", () => {
    const form = fakeForm({ title: "" });
    const error = apiError(400, "VALIDATION", "Invalid input", { slug: "Already taken" });

    expect(applyFieldErrors(form, error)).toBe("Already taken");
  });

  it("returns the general message when the error has no fields", () => {
    const form = fakeForm({ title: "" });

    expect(applyFieldErrors(form, apiError(409, "CONFLICT", "Reload the product and make the change again"))).toBe(
      "Reload the product and make the change again",
    );
  });
});
