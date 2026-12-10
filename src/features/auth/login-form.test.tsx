import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import { makeStore } from "@/store";
import { api, server } from "@/test/server";
import { LoginForm } from "./login-form";

describe("LoginForm", () => {
  it("forgets the typed email and password once logged in", async () => {
    server.use(
      http.post(api("/admin/auth/login"), () =>
        HttpResponse.json({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "token-1" }),
      ),
    );
    const onSuccess = vi.fn();
    render(
      <Provider store={makeStore()}>
        <LoginForm onSuccess={onSuccess} />
      </Provider>,
    );
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Email"), "owner@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    await user.click(screen.getByRole("button", { name: "Log in" }));

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Email")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  });
});
