import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Activity } from "react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import { makeStore } from "@/store";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { AdminAccounts } from "./admin-accounts";
import { PasswordForm } from "./password-form";
import { ShopForm } from "./shop-form";

const settings = {
  shopName: "Shop",
  tagline: "",
  phone: "",
  whatsappNumber: "917021087387",
  address: "",
  openingHours: "",
  footerBlurb: "",
  defaultLowStockThreshold: 3,
};

const PASSWORD = "a-long-enough-password";

describe("ShopForm", () => {
  it("tests the saved number, not the typed one, and shows what the server stored", async () => {
    let sent: unknown;
    server.use(
      http.put(api("/admin/settings"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...settings, whatsappNumber: "919876543210" });
      }),
    );
    const { user } = renderWithStore(<ShopForm settings={settings} />);
    const link = screen.getByRole("link", { name: "Test WhatsApp" });
    expect(link).toHaveAttribute("href", "https://wa.me/917021087387");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    const number = screen.getByLabelText("WhatsApp number");
    await user.clear(number);
    await user.type(number, "98765 43210");
    expect(link).toHaveAttribute("href", "https://wa.me/917021087387");
    expect(screen.getByText(/The test opens the saved number/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save shop details" }));
    await waitFor(() => expect(number).toHaveValue("919876543210"));
    expect(sent).toEqual({ ...settings, whatsappNumber: "98765 43210" });
  });
});

describe("PasswordForm", () => {
  const fill = async (user: ReturnType<typeof renderWithStore>["user"]) => {
    await user.type(screen.getByLabelText("Current password"), "wrong");
    await user.type(screen.getByLabelText("New password"), PASSWORD);
    await user.type(screen.getByLabelText("New password again"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Change password" }));
  };

  it("shows a wrong current password beside its field and clears that field", async () => {
    server.use(
      http.post(api("/admin/auth/password"), () =>
        HttpResponse.json(
          { error: { code: "VALIDATION", message: "Invalid input", fields: { currentPassword: "Wrong password" } } },
          { status: 400 },
        ),
      ),
    );
    const { user, store } = renderWithStore(<PasswordForm />);
    await fill(user);
    expect(await screen.findByText("Wrong password")).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    expect(JSON.stringify(store.getState())).not.toContain(PASSWORD);
  });

  it("clears every field after a change and keeps nothing in the store", async () => {
    server.use(http.post(api("/admin/auth/password"), () => new HttpResponse(null, { status: 204 })));
    const { user, store } = renderWithStore(<PasswordForm />);
    await fill(user);
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveValue(""));
    expect(screen.getByLabelText("New password again")).toHaveValue("");
    expect(JSON.stringify(store.getState())).not.toContain(PASSWORD);
  });
});

describe("leaving the screen", () => {
  it("forgets a typed password", async () => {
    const store = makeStore();
    const tree = (mode: "visible" | "hidden") => (
      <Provider store={store}>
        <Activity mode={mode}>
          <PasswordForm />
        </Activity>
      </Provider>
    );
    const user = userEvent.setup();
    const view = render(tree("visible"));
    await user.type(screen.getByLabelText("New password"), PASSWORD);
    view.rerender(tree("hidden"));
    view.rerender(tree("visible"));
    expect(screen.getByLabelText("New password")).toHaveValue("");
  });
});

describe("AdminAccounts", () => {
  const users = [
    { id: "u1", email: "owner@example.com" },
    { id: "u2", email: "helper@example.com" },
  ];

  it("cannot delete yourself, and explains an account with stock history", async () => {
    server.use(
      http.get(api("/admin/users"), () => HttpResponse.json(users)),
      http.delete(api("/admin/users/u2"), () =>
        HttpResponse.json({ error: { code: "IN_USE", message: "This account has stock history and cannot be deleted" } }, { status: 409 }),
      ),
    );
    const { user } = renderWithStore(<AdminAccounts />);
    await user.click(await screen.findByRole("button", { name: "Delete helper@example.com" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("This account has stock history and cannot be deleted")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete owner@example.com" })).toBeNull();
  });

  it("adds an account and clears the password", async () => {
    let sent: unknown;
    server.use(
      http.get(api("/admin/users"), () => HttpResponse.json(users)),
      http.post(api("/admin/users"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ id: "u3", email: "new@example.com" }, { status: 201 });
      }),
    );
    const { user, store } = renderWithStore(<AdminAccounts />);
    await user.type(screen.getByLabelText("Email"), "New@Example.com");
    await user.type(screen.getByLabelText("Their password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Add account" }));
    await waitFor(() => expect(screen.getByLabelText("Their password")).toHaveValue(""));
    expect(sent).toEqual({ email: "new@example.com", password: PASSWORD });
    expect(JSON.stringify(store.getState())).not.toContain(PASSWORD);
  });
});
