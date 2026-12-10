import { apiErrorOf, errorMessage } from "@/lib/errors";

/** The API accepts these three by content, and nothing else. */
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const IMAGE_RULES = "JPEG, PNG or WebP, up to 8 MB each. iPhone HEIC photos are not accepted.";

const HEIC = /\.(heic|heif)$/i;

/** Why this file cannot be uploaded, or null. Checked before sending, so a phone does not wait for a no. */
export function checkImageFile(file: { name: string; type: string; size: number }): string | null {
  if (/^image\/hei[cf]/i.test(file.type) || HEIC.test(file.name)) {
    return "iPhone HEIC photos cannot be used. Share or export the photo as JPEG first.";
  }
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return "Only JPEG, PNG and WebP images can be used.";
  if (file.size > MAX_IMAGE_BYTES) {
    const size = (file.size / (1024 * 1024)).toFixed(1);
    return `This file is ${size} MB, larger than 8 MB.`;
  }
  return null;
}

/** The API puts what is wrong with an upload under `fields.file`. */
export function uploadErrorMessage(error: unknown): string {
  const fields = apiErrorOf(error)?.fields;
  if (fields?.file) return fields.file;
  const { status, originalStatus } = (error ?? {}) as { status?: unknown; originalStatus?: unknown };
  if (status === 413 || originalStatus === 413) return "This file is too large to upload.";
  return errorMessage(error);
}
