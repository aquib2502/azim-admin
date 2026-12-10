import { act, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Activity } from "react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_URL } from "@/lib/store-url";
import { makeStore } from "@/store";
import type { Page } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { cmsApi } from "../api";
import { PageEditor, PageForm } from "./page-editor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), bfcacheId: "1" }) }));

const empty: Page = { slug: "about", title: "About", body: "", active: false };

describe("PageForm", () => {
  it("cannot be switched on while the page is empty", async () => {
    const { user } = renderWithStore(<PageForm page={empty} />);
    const active = screen.getByRole("switch", { name: "Show on the website" });
    expect(active).toBeDisabled();
    await user.type(screen.getByLabelText("Page text"), "Words");
    expect(active).toBeEnabled();
  });

  it("does not save an active page whose text was emptied", async () => {
    const { user } = renderWithStore(<PageForm page={{ ...empty, body: "x", active: true }} />);
    await user.clear(screen.getByLabelText("Page text"));
    await user.click(screen.getByRole("button", { name: "Save page" }));
    expect(await screen.findByText("Write the page before showing it on the website")).toBeInTheDocument();
  });

  it("previews Markdown with HTML left as text and links opening apart", async () => {
    const body = '## Hours\n\n<img src=x onerror="alert(1)">\n\n[map](https://example.com) [bad](javascript:alert(1))';
    const { container } = renderWithStore(<PageForm page={{ ...empty, body }} />);
    expect(screen.getByRole("heading", { name: "Hours" })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("link", { name: "map" })).toHaveAttribute("rel", "noopener noreferrer");
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it("sends links to places on the website to the store, not the panel", () => {
    renderWithStore(<PageForm page={{ ...empty, body: "[returns](/returns) [away](//example.com/x) [mail](mailto:a@b.in)" }} />);
    expect(screen.getByRole("link", { name: "returns" })).toHaveAttribute("href", `${STORE_URL}/returns`);
    expect(screen.getByRole("link", { name: "away" })).toHaveAttribute("href", "//example.com/x");
    expect(screen.getByRole("link", { name: "mail" })).toHaveAttribute("href", "mailto:a@b.in");
  });

  it("saves the whole page", async () => {
    let sent: unknown;
    server.use(
      http.put(api("/admin/pages/about"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...empty, body: "Words", active: true });
      }),
    );
    const { user } = renderWithStore(<PageForm page={empty} />);
    await user.type(screen.getByLabelText("Page text"), "Words");
    await user.click(screen.getByRole("switch", { name: "Show on the website" }));
    await user.click(screen.getByRole("button", { name: "Save page" }));
    await waitFor(() => expect(sent).toEqual({ title: "About", body: "Words", active: true }));
  });
});

describe("PageEditor kept alive", () => {
  afterEach(() => vi.useRealTimers());

  it("does not go back to an older copy when the cache is dropped", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let body = "Saved";
    let hang = false;
    server.use(
      http.get(api("/admin/pages"), async () => {
        if (hang) await new Promise(() => {});
        return HttpResponse.json([{ ...empty, body }]);
      }),
    );
    const store = makeStore();
    const tree = (mode: "visible" | "hidden") => (
      <Provider store={store}>
        <Activity mode={mode}>
          <PageEditor slug="about" />
        </Activity>
      </Provider>
    );
    const view = render(tree("visible"));
    expect(await screen.findByLabelText("Page text")).toHaveValue("Saved");
    body = "Newer";
    act(() => void store.dispatch(cmsApi.util.invalidateTags(["Page"])));
    await waitFor(() => expect(screen.getByLabelText("Page text")).toHaveValue("Newer"));
    view.rerender(tree("hidden"));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    hang = true;
    view.rerender(tree("visible"));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByLabelText("Page text")).toHaveValue("Newer");
  });
});
