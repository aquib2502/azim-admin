import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { HomeSection } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { SectionList } from "./section-list";

const section = (id: string, heading: string, order: number): HomeSection => ({
  id,
  order,
  active: true,
  type: "recommend_teaser",
  content: { heading, text: "" },
});
const sections = [section("s1", "First", 0), section("s2", "Second", 1), section("s3", "Third", 2)];

describe("SectionList", () => {
  it("sends the full id list when a section is moved, and only the switch when switched", async () => {
    const sent: unknown[] = [];
    server.use(
      http.get(api("/admin/sections"), () => HttpResponse.json(sections)),
      http.put(api("/admin/sections/order"), async ({ request }) => {
        sent.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
      http.patch(api("/admin/sections/:id"), async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...sections[0], active: false });
      }),
    );
    const { user } = renderWithStore(<SectionList />);

    await user.click(await screen.findByRole("button", { name: "Move Third up" }));
    await waitFor(() => expect(sent).toEqual([{ ids: ["s1", "s3", "s2"] }]));

    await user.click(screen.getByRole("switch", { name: "Show First on the website" }));
    await waitFor(() => expect(sent[1]).toEqual({ active: false }));
    expect(screen.getByRole("link", { name: "See my website" })).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("writes nothing on opening", async () => {
    const writes: string[] = [];
    server.use(
      http.get(api("/admin/sections"), () => HttpResponse.json([])),
      http.all(api("/*"), ({ request }) => {
        writes.push(request.method);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithStore(<SectionList />);
    expect(await screen.findByText(/The home page has no sections/)).toBeInTheDocument();
    expect(writes).toEqual([]);
  });
});
