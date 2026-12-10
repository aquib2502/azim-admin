import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import type { Page } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { PageForm } from "./page-editor";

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
