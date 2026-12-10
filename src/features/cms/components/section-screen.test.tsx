import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Activity } from "react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeStore } from "@/store";
import { sessionStarted } from "@/store/auth-slice";
import { api, server } from "@/test/server";
import { cmsApi } from "../api";
import { EditSection, NewSection } from "./section-screen";

const router = { push: vi.fn(), replace: vi.fn(), bfcacheId: "1" };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const section = { id: "s1", order: 0, active: true, type: "recommend_teaser", content: { heading: "Saved", text: "" } };

function mount(ui: React.ReactElement) {
  const store = makeStore();
  store.dispatch(sessionStarted({ user: { id: "u1", email: "owner@example.com" }, csrfToken: "t" }));
  const tree = (mode: "visible" | "hidden") => (
    <Provider store={store}>
      <Activity mode={mode}>{ui}</Activity>
    </Provider>
  );
  const view = render(tree("visible"));
  return { store, show: (mode: "visible" | "hidden") => view.rerender(tree(mode)) };
}

afterEach(() => vi.useRealTimers());

describe("section screens kept alive", () => {
  it("keeps an edit draft that was hidden for more than a minute", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let reads = 0;
    server.use(
      http.get(api("/admin/sections"), () => {
        reads += 1;
        return HttpResponse.json([section]);
      }),
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const screenOf = mount(<EditSection id="s1" />);
    await user.type(await screen.findByLabelText("Heading"), " and typed");
    screenOf.show("hidden");
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    screenOf.show("visible");
    expect(screen.getByLabelText("Heading")).toHaveValue("Saved and typed");
    await waitFor(() => expect(reads).toBe(2));
    expect(screen.getByLabelText("Heading")).toHaveValue("Saved and typed");
  });

  it("does not go back to an older copy when the cache is dropped", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let heading = "Saved";
    let hang = false;
    server.use(
      http.get(api("/admin/sections"), async () => {
        if (hang) await new Promise(() => {});
        return HttpResponse.json([{ ...section, content: { heading, text: "" } }]);
      }),
    );
    const screenOf = mount(<EditSection id="s1" />);
    expect(await screen.findByLabelText("Heading")).toHaveValue("Saved");
    heading = "Newer";
    act(() => void screenOf.store.dispatch(cmsApi.util.invalidateTags(["Section"])));
    await waitFor(() => expect(screen.getByLabelText("Heading")).toHaveValue("Newer"));
    screenOf.show("hidden");
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    hang = true;
    screenOf.show("visible");
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByLabelText("Heading")).toHaveValue("Newer");
  });

  it("does not move the admin when a new section's save ends after they left", async () => {
    const idle = () => {};
    let release: () => void = idle;
    server.use(
      http.post(api("/admin/sections"), async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return HttpResponse.json(section, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    const screenOf = mount(<NewSection type="recommend_teaser" />);
    await user.type(screen.getByLabelText("Heading"), "New one");
    await user.click(screen.getByRole("button", { name: "Save section" }));
    screenOf.show("hidden");
    await waitFor(() => expect(release).not.toBe(idle));
    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    expect(router.replace).not.toHaveBeenCalled();
    // Back returns to this screen: it must not still hold the section that was just saved.
    screenOf.show("visible");
    expect(screen.getByLabelText("Heading")).toHaveValue("");
  });
});
