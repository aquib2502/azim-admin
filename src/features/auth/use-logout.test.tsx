import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Provider } from "react-redux";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { leaveTo } from "@/lib/navigation";
import { makeStore } from "@/store";
import { sessionStarted } from "@/store/auth-slice";
import { api, server } from "@/test/server";
import { useLogout } from "./use-logout";

vi.mock("@/lib/navigation", () => ({ leaveTo: vi.fn(), reloadPage: vi.fn() }));
const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), forward: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

function LogoutButton() {
  const { logout, isLoggingOut } = useLogout();
  return (
    <button type="button" disabled={isLoggingOut} onClick={() => void logout()}>
      Log out
    </button>
  );
}

function setup() {
  const store = makeStore();
  store.dispatch(sessionStarted({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "token-1" }));
  render(
    <Provider store={store}>
      <LogoutButton />
      <Toaster />
    </Provider>,
  );
  return store;
}

describe("useLogout", () => {
  beforeEach(() => vi.clearAllMocks());
  // Sonner keeps its toasts outside React, across tests.
  afterEach(() => toast.dismiss());

  it("leaves with a full page load once the server has ended the session", async () => {
    server.use(http.post(api("/admin/auth/logout"), () => new HttpResponse(null, { status: 204 })));
    const store = setup();

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    await vi.waitFor(() => expect(leaveTo).toHaveBeenCalledWith("/login"));
    expect(store.getState().auth.user).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("leaves when the session had already ended (401)", async () => {
    server.use(
      http.post(api("/admin/auth/logout"), () =>
        HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Please log in" } }, { status: 401 }),
      ),
    );
    setup();

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    await vi.waitFor(() => expect(leaveTo).toHaveBeenCalledWith("/login"));
  });

  it("stays put and says so when the server could not log out", async () => {
    server.use(
      http.post(api("/admin/auth/logout"), () =>
        HttpResponse.json({ error: { code: "INTERNAL", message: "Something went wrong" } }, { status: 500 }),
      ),
    );
    const store = setup();

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByText(/could not log out/i)).toBeInTheDocument();
    expect(leaveTo).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(store.getState().auth.user?.id).toBe("u1");
    expect(store.getState().auth.csrfToken).toBe("token-1");
    expect(screen.getByRole("button", { name: "Log out" })).toBeEnabled();
  });

  it("stays put when the server cannot be reached", async () => {
    server.use(http.post(api("/admin/auth/logout"), () => HttpResponse.error()));
    const store = setup();

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByText(/could not log out/i)).toBeInTheDocument();
    expect(leaveTo).not.toHaveBeenCalled();
    expect(store.getState().auth.user?.id).toBe("u1");
  });
});
