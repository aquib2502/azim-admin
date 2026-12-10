import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { Provider } from "react-redux";
import { makeStore } from "@/store";
import { sessionStarted } from "@/store/auth-slice";

/** A screen as a logged-in admin sees it, with a fresh store. */
export function renderWithStore(ui: ReactElement, options: Parameters<typeof userEvent.setup>[0] = {}) {
  const store = makeStore();
  store.dispatch(sessionStarted({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "token-1" }));
  const view = render(<Provider store={store}>{ui}</Provider>);
  return { ...view, store, user: userEvent.setup(options) };
}
