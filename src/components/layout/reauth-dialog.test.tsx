import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeStore } from "@/store";
import { sessionStarted } from "@/store/auth-slice";
import { baseApi } from "@/store/base-api";
import { reloadPage } from "@/lib/navigation";
import { api, server } from "@/test/server";
import { ReauthDialog } from "./reauth-dialog";

const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), forward: vi.fn() };
vi.mock("@/lib/navigation", () => ({ leaveTo: vi.fn(), reloadPage: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/products/p1" }));

const testApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    reauthThing: build.query<{ title: string }, void>({ query: () => "/admin/reauth-thing" }),
  }),
});

function Screen() {
  const { data } = testApi.useReauthThingQuery();
  return (
    <>
      <label>
        Title
        <input defaultValue="" />
      </label>
      <p>{data ? `Loaded ${data.title}` : "Not loaded"}</p>
      <ReauthDialog />
    </>
  );
}

describe("ReauthDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens when the session ends, keeps what was typed, and reloads after logging in", async () => {
    let loggedIn = false;
    server.use(
      http.get(api("/admin/reauth-thing"), () =>
        loggedIn
          ? HttpResponse.json({ title: "Thobe" })
          : HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please log in" } }, { status: 401 }),
      ),
      http.post(api("/admin/auth/login"), async ({ request }) => {
        const body = (await request.json()) as { email: string; password: string };
        loggedIn = body.password === "correct horse";
        return loggedIn
          ? HttpResponse.json({ user: { id: "u1", email: body.email }, csrfToken: "new-token" })
          : HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Wrong email or password" } }, { status: 401 });
      }),
    );
    const store = makeStore();
    store.dispatch(sessionStarted({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "old-token" }));
    render(
      <Provider store={store}>
        <Screen />
      </Provider>,
    );
    const user = userEvent.setup();
    const dialog = await screen.findByRole("dialog", { name: "Log in again" });
    expect(screen.getByLabelText("Email")).toHaveValue("owner@example.com");

    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Wrong email or password")).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Loaded Thobe")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(store.getState().auth.csrfToken).toBe("new-token");
    expect(store.getState().ui.reauthRequired).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("reloads instead of carrying on when a different admin logs in", async () => {
    let loggedIn = false;
    let loads = 0;
    server.use(
      http.get(api("/admin/reauth-thing"), () => {
        loads += 1;
        return loggedIn
          ? HttpResponse.json({ title: "Thobe" })
          : HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please log in" } }, { status: 401 });
      }),
      http.post(api("/admin/auth/login"), async ({ request }) => {
        const body = (await request.json()) as { email: string };
        loggedIn = true;
        return HttpResponse.json({ user: { id: "u2", email: body.email }, csrfToken: "helper-token" });
      }),
    );
    const store = makeStore();
    store.dispatch(sessionStarted({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "old-token" }));
    render(
      <Provider store={store}>
        <Screen />
      </Provider>,
    );
    const user = userEvent.setup();
    await screen.findByRole("dialog", { name: "Log in again" });

    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "helper@example.com");
    await user.type(screen.getByLabelText("Password"), "their password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await vi.waitFor(() => expect(reloadPage).toHaveBeenCalledOnce());
    expect(loads).toBe(1);
    expect(screen.queryByText("Loaded Thobe")).not.toBeInTheDocument();
  });
});

