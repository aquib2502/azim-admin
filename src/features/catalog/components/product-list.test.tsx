import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { ProductList } from "./product-list";

const cap: Product = {
  id: "p1",
  title: "Prayer cap",
  slug: "prayer-cap",
  description: "",
  categoryId: "caps",
  active: true,
  featured: false,
  trackStock: false,
  version: 4,
  tags: [],
  needs: [],
  audiences: [],
  purposes: [],
  images: [],
  variants: [
    {
      id: "v1",
      size: null,
      colour: null,
      sku: "AZ-AAAAAA",
      pricePaise: 12050,
      salePricePaise: null,
      lowStockThreshold: null,
      stockOnHand: 0,
      active: true,
      hasHistory: false,
    },
  ],
};

describe("ProductList", () => {
  it("switches a product off through its own route, sending nothing else", async () => {
    const queries: string[] = [];
    let sent: unknown;
    const fullSave = { count: 0 };
    server.use(
      http.get(api("/admin/categories"), () => HttpResponse.json([])),
      http.get(api("/admin/products"), ({ request }) => {
        queries.push(new URL(request.url).search);
        return HttpResponse.json({ items: [cap], page: 1, pageSize: 20, total: 1 });
      }),
      http.patch(api("/admin/products/p1/active"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...cap, active: false, version: 5 });
      }),
      http.patch(api("/admin/products/p1"), () => {
        fullSave.count += 1;
        return HttpResponse.json(cap);
      }),
    );
    const { user } = renderWithStore(<ProductList />);
    expect((await screen.findAllByText("₹120.50")).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("switch", { name: "Show Prayer cap on the website" }));
    await waitFor(() => expect(sent).toEqual({ active: false }));
    expect(fullSave.count).toBe(0);

    await user.selectOptions(screen.getByLabelText("On the website"), "Hidden");
    await waitFor(() => expect(queries.at(-1)).toContain("active=false"));
    await user.type(screen.getByLabelText("Search by name or item code"), "cap");
    await waitFor(() => expect(queries.at(-1)).toContain("q=cap"));
  });
});
