import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { authApi } from "@/features/auth/api";
import { errorMessage } from "@/lib/errors";
import { api, server } from "@/test/server";
import { sessionStarted } from "./auth-slice";
import { baseApi } from "./base-api";
import { makeStore } from "./index";

const testApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    things: build.query<{ ok: boolean }, void>({ query: () => "/admin/things" }),
    saveThing: build.mutation<{ ok: boolean }, { name: string }>({
      query: (body) => ({ url: "/admin/things", method: "POST", body }),
    }),
  }),
});

const signedIn = () => {
  const store = makeStore();
  store.dispatch(sessionStarted({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "token-1" }));
  return store;
};

const unauthenticated = () =>
  HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please log in" } }, { status: 401 });

describe("baseApi", () => {
  it("sends the session's CSRF token on a POST", async () => {
    let sent: string | null = null;
    server.use(
      http.post(api("/admin/things"), ({ request }) => {
        sent = request.headers.get("x-csrf-token");
        return HttpResponse.json({ ok: true });
      }),
    );
    const store = signedIn();

    const result = await store.dispatch(testApi.endpoints.saveThing.initiate({ name: "Cap" }));

    expect(result.data).toEqual({ ok: true });
    expect(sent).toBe("token-1");
  });

  it("asks for a new login when a request answers 401 mid-session, and stays on the page", async () => {
    server.use(http.get(api("/admin/things"), unauthenticated));
    window.history.replaceState(null, "", "/products/p1");
    const store = signedIn();

    await store.dispatch(testApi.endpoints.things.initiate());

    expect(store.getState().ui.reauthRequired).toBe(true);
    expect(store.getState().auth.user?.email).toBe("owner@example.com");
    expect(window.location.pathname).toBe("/products/p1");
  });

  it("does not ask for a new login when nobody was logged in", async () => {
    server.use(http.get(api("/admin/auth/me"), unauthenticated));
    const store = makeStore();

    await store.dispatch(authApi.endpoints.me.initiate());

    expect(store.getState().ui.reauthRequired).toBe(false);
  });

  it("treats a 401 from the login form as a wrong password, not an expired session", async () => {
    server.use(
      http.post(api("/admin/auth/login"), () =>
        HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Wrong email or password" } }, { status: 401 }),
      ),
    );
    const store = signedIn();

    const result = await store.dispatch(authApi.endpoints.login.initiate({ email: "a@b.co", password: "nope" }));

    expect(result.error).toMatchObject({ status: 401 });
    expect(store.getState().ui.reauthRequired).toBe(false);
  });

  it("keeps the CSRF token from login and from /auth/me", async () => {
    server.use(
      http.post(api("/admin/auth/login"), () =>
        HttpResponse.json({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "from-login" }),
      ),
      http.get(api("/admin/auth/me"), () =>
        HttpResponse.json({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "from-me" }),
      ),
    );
    const store = makeStore();

    await store.dispatch(authApi.endpoints.login.initiate({ email: "owner@example.com", password: "secret" }));
    expect(store.getState().auth.csrfToken).toBe("from-login");

    await store.dispatch(authApi.endpoints.me.initiate(undefined, { forceRefetch: true }));
    expect(store.getState().auth.csrfToken).toBe("from-me");
  });

  it("refreshes a rejected CSRF token once and repeats the write", async () => {
    const tokens: (string | null)[] = [];
    server.use(
      http.post(api("/admin/things"), ({ request }) => {
        const token = request.headers.get("x-csrf-token");
        tokens.push(token);
        return token === "fresh"
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ error: { code: "CSRF", message: "Missing or invalid CSRF token" } }, { status: 403 });
      }),
      http.get(api("/admin/auth/me"), () =>
        HttpResponse.json({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "fresh" }),
      ),
    );
    const store = signedIn();

    const result = await store.dispatch(testApi.endpoints.saveThing.initiate({ name: "Cap" }));

    expect(result.data).toEqual({ ok: true });
    expect(tokens).toEqual(["token-1", "fresh"]);
    expect(store.getState().auth.csrfToken).toBe("fresh");
  });

  it("does not repeat a write when the session now belongs to someone else", async () => {
    let writes = 0;
    server.use(
      http.post(api("/admin/things"), () => {
        writes += 1;
        return HttpResponse.json({ error: { code: "CSRF", message: "Missing or invalid CSRF token" } }, { status: 403 });
      }),
      // Another tab logged in as a different admin: the cookie now names them.
      http.get(api("/admin/auth/me"), () =>
        HttpResponse.json({ user: { id: "u2", email: "helper@example.com" }, csrfToken: "theirs" }),
      ),
    );
    const store = signedIn();

    const result = await store.dispatch(testApi.endpoints.saveThing.initiate({ name: "Cap" }));

    expect(writes).toBe(1);
    expect(result.error).toMatchObject({ status: 403 });
    expect(store.getState().auth.accountChanged).toBe(true);
  });

  it("does not retry either of two writes sent as one admin once the session names another", async () => {
    const sent: string[] = [];
    let release!: () => void;
    const bothSent = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post(api("/admin/things"), async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        const token = request.headers.get("x-csrf-token");
        sent.push(`${name}:${token}`);
        if (token === "token-1") {
          // Hold both first attempts until both are in flight, as with two quick saves.
          if (sent.length === 2) release();
          await bothSent;
          return HttpResponse.json({ error: { code: "CSRF", message: "Missing or invalid CSRF token" } }, { status: 403 });
        }
        return HttpResponse.json({ ok: true });
      }),
      http.get(api("/admin/auth/me"), () =>
        HttpResponse.json({ user: { id: "u2", email: "helper@example.com" }, csrfToken: "theirs" }),
      ),
    );
    const store = signedIn();

    const [a, b] = await Promise.all([
      store.dispatch(testApi.endpoints.saveThing.initiate({ name: "A" })),
      store.dispatch(testApi.endpoints.saveThing.initiate({ name: "B" })),
    ]);

    expect(sent.filter((entry) => entry.endsWith(":theirs"))).toEqual([]);
    expect(a.error).toMatchObject({ status: 403 });
    expect(b.error).toMatchObject({ status: 403 });
    expect(store.getState().auth.accountChanged).toBe(true);
  });

  it("sends no write at all once the session is known to belong to another admin", async () => {
    let writes = 0;
    server.use(
      http.post(api("/admin/things"), () => {
        writes += 1;
        return HttpResponse.json({ ok: true });
      }),
    );
    const store = signedIn();
    store.dispatch(sessionStarted({ user: { id: "u2", email: "helper@example.com" }, csrfToken: "theirs" }));
    expect(store.getState().auth.accountChanged).toBe(true);

    const result = await store.dispatch(testApi.endpoints.saveThing.initiate({ name: "C" }));

    expect(writes).toBe(0);
    expect(result.error).toBeDefined();
    expect(errorMessage(result.error)).toMatch(/logged in as someone else/i);
  });

  it("still reads while the page reloads for the other admin", async () => {
    server.use(http.get(api("/admin/things"), () => HttpResponse.json({ ok: true })));
    const store = signedIn();
    store.dispatch(sessionStarted({ user: { id: "u2", email: "helper@example.com" }, csrfToken: "theirs" }));

    const result = await store.dispatch(testApi.endpoints.things.initiate());

    expect(result.data).toEqual({ ok: true });
  });
});

