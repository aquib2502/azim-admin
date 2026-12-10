import { describe, expect, it } from "vitest";
import { checkImageFile, MAX_IMAGE_BYTES, uploadErrorMessage } from "./upload";

const file = (name: string, type: string, size = 1000) => ({ name, type, size });

describe("checkImageFile", () => {
  it("accepts JPEG, PNG and WebP up to 8 MB", () => {
    expect(checkImageFile(file("a.jpg", "image/jpeg"))).toBeNull();
    expect(checkImageFile(file("a.png", "image/png"))).toBeNull();
    expect(checkImageFile(file("a.webp", "image/webp", MAX_IMAGE_BYTES))).toBeNull();
    expect(MAX_IMAGE_BYTES).toBe(8 * 1024 * 1024);
  });

  it("refuses a file over 8 MB and says how large it is", () => {
    expect(checkImageFile(file("big.jpg", "image/jpeg", MAX_IMAGE_BYTES + 1))).toMatch(/larger than 8 MB/);
    expect(checkImageFile(file("big.jpg", "image/jpeg", 12 * 1024 * 1024))).toBe(
      "This file is 12.0 MB, larger than 8 MB.",
    );
  });

  it("names iPhone HEIC photos, even when the browser gives them no type", () => {
    for (const photo of [file("IMG_1.HEIC", "image/heic"), file("IMG_2.heic", ""), file("IMG_3.heif", "image/heif")]) {
      expect(checkImageFile(photo)).toMatch(/HEIC/);
    }
  });

  it("refuses every other type", () => {
    expect(checkImageFile(file("a.gif", "image/gif"))).toBe("Only JPEG, PNG and WebP images can be used.");
    expect(checkImageFile(file("a.svg", "image/svg+xml"))).toMatch(/Only JPEG/);
    expect(checkImageFile(file("a.pdf", "application/pdf"))).toMatch(/Only JPEG/);
  });
});

describe("uploadErrorMessage", () => {
  const refusal = (fields: Record<string, string>) => ({
    status: 400,
    data: { error: { code: "VALIDATION", message: "Invalid input", fields } },
  });

  it("shows what the server said about the file", () => {
    expect(uploadErrorMessage(refusal({ file: "Not a readable JPEG, PNG or WebP image" }))).toBe(
      "Not a readable JPEG, PNG or WebP image",
    );
  });

  it("explains a refusal for size from a proxy that answers without JSON", () => {
    expect(uploadErrorMessage({ status: "PARSING_ERROR", originalStatus: 413, data: "<html>" })).toBe(
      "This file is too large to upload.",
    );
  });

  it("falls back to the usual messages", () => {
    expect(uploadErrorMessage({ status: "FETCH_ERROR", error: "x" })).toMatch(/Cannot reach the server/);
  });
});
