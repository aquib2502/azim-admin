const BASE = "http://panel.invalid";

/**
 * The return path after logging in, from `?next=`. Only a path inside this site is kept,
 * so a crafted link cannot send the admin to another site after login. Anything else is "/".
 */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  // Encoded slashes or backslashes at the start, and control characters, have no honest use here.
  if (/^\/(%2f|%5c)/i.test(value) || /[\u0000-\u001f\\]/.test(value)) return "/";

  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE || url.pathname === "/login") return "/";
  const path = `${url.pathname}${url.search}${url.hash}`;
  // Dot segments can collapse into a protocol-relative path ("/..//evil.example" -> "//evil.example"),
  // so the result is checked too, not only the input.
  if (path.startsWith("//") || path.startsWith("/\\")) return "/";
  return path;
}
