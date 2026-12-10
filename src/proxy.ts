import { NextResponse, type NextRequest } from "next/server";

/** Set by the API on login (HttpOnly). Its presence is only a hint; the API decides on every request. */
const SESSION_COOKIE = "azim_admin";

/**
 * A first visit without a session cookie goes straight to /login, remembering where it was going.
 * A cookie that has expired on the server is caught by AuthGate, which also sends the visitor to /login.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const login = new URL("/login", request.url);
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/") login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  // Every page except /login; never the API, media, Next's own files or files with an extension.
  // Backslashes are doubled because this is a JS string: the regex itself must see \. and \w
  // (a single backslash would be dropped, so ".*.[w]+$" would skip every path ending in "w").
  // The login exclusion is anchored so /login-help is still guarded. Covered by proxy.test.ts.
  matcher: ["/((?!login$|login/|api/|media/|_next/|.*\\.[\\w]+$).*)"],
};
