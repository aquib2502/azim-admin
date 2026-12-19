import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { Activity, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InventoryRow, Product } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { attar, thobe } from "../test-rows";
import { InventoryList } from "./inventory-list";

vi.mock("next/navigation", async () => ({
  useSearchParams: (await import("@/test/search-params")).useSearchParams,
}));

beforeEach(() => window.history.replaceState(null, "", "/inventory"));

const untracked: InventoryRow = {
  ...thobe,
  variantId: "v3",
  productId: "p3",
  productTitle: "Prayer mat",
  variantLabel: "",
  sku: "AZ-CCCCCC",
  trackStock: false,
  stockOnHand: 0,
  state: "untracked",
  productActive: false,
};

function backend(rows: InventoryRow[] = [thobe, attar, untracked]) {
  const state = { rows: rows.map((row) => ({ ...row })), queries: [] as string[], writes: [] as unknown[] };
  server.use(
    http.get(api("/admin/categories"), () => HttpResponse.json([])),
    http.get(api("/admin/inventory"), ({ request }) => {
      const url = new URL(request.url);
      state.queries.push(url.search);
      const q = url.searchParams.get("q");
      const items = q ? state.rows.filter((row) => row.sku === q || row.productTitle.includes(q)) : state.rows;
      return HttpResponse.json({ items, page: 1, pageSize: 20, total: items.length });
    }),
  );
  return state;
}

const row = (name: string) => screen.getByRole("link", { name }).closest("tr")!;

describe("InventoryList", () => {
  it("shows each variant's stock and writes nothing by loading", async () => {
    backend();
    const writes = vi.fn();
    server.use(http.all(api("/admin/*"), ({ request }) => void (request.method !== "GET" && writes())));
    renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });

    expect(row("Thobe")).toHaveTextContent("M / White");
    expect(row("Thobe")).toHaveTextContent("In stock");
    expect(row("Attar")).toHaveTextContent("Low stock");
    expect(row("Prayer mat")).toHaveTextContent("Not counted");
    expect(row("Prayer mat")).toHaveTextContent("Product hidden from website");
    expect(within(row("Prayer mat")).queryByRole("button", { name: /Add stock/ })).not.toBeInTheDocument();
    expect(
      within(row("Prayer mat")).getByRole("button", { name: "Start counting stock for Prayer mat" }),
    ).toBeInTheDocument();
    expect(writes).not.toHaveBeenCalled();
  });

  it("sends the search and filters", async () => {
    const state = backend();
    const { user } = renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });

    await user.selectOptions(screen.getByLabelText("Stock level"), "Low stock");
    await waitFor(() => expect(state.queries.at(-1)).toContain("state=low"));
    await user.selectOptions(screen.getByLabelText("On the website"), "Hidden");
    await waitFor(() => expect(state.queries.at(-1)).toContain("active=false"));
    await user.type(screen.getByLabelText("Search by name or item code"), "Att");
    await waitFor(() => expect(state.queries.at(-1)).toContain("q=Att"));
  });

  it("switches a variant off at once, and back if refused", async () => {
    backend();
    const sent: unknown[] = [];
    server.use(
      http.patch(api("/admin/inventory/v1"), async ({ request }) => {
        sent.push(await request.json());
        await delay(50);
        return HttpResponse.json({ error: { code: "NOT_FOUND", message: "Variant not found" } }, { status: 404 });
      }),
    );
    const { user } = renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });
    const toggle = screen.getByRole("switch", { name: "Sell Thobe, M / White on the website" });

    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(await screen.findByText(/Thobe, M \/ White was not changed\. Variant not found/)).toBeInTheDocument();
    expect(toggle).toBeChecked();
    expect(sent).toEqual([{ active: false }]);
  });

  it("changes the low stock level, reading the variant's own first", async () => {
    backend();
    const sent: unknown[] = [];
    server.use(
      http.get(api("/admin/products/p1"), () =>
        HttpResponse.json({ id: "p1", variants: [{ id: "v1", lowStockThreshold: 4 }] } as unknown as Product),
      ),
      http.patch(api("/admin/inventory/v1"), async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(thobe);
      }),
    );
    const { user } = renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });

    await user.click(screen.getByRole("button", { name: "More for Thobe, M / White" }));
    await user.click(await screen.findByRole("menuitem", { name: "Low stock warning" }));
    const field = await screen.findByLabelText("Warn me when this many are left");
    expect(field).toHaveValue("4");
    await user.clear(field);
    await user.click(screen.getByRole("button", { name: "Save warning" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([{ lowStockThreshold: null }]);
  });

  // The screen is only hidden when the admin goes elsewhere, and a slow save carries on.
  it("lets a save that outlives its dialog touch nothing else, and holds that row until it ends", async () => {
    backend();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post(api("/admin/inventory/v1/stock"), async () => {
        await held;
        return HttpResponse.json({ stockOnHand: 6, movement: { id: "m1" } });
      }),
    );
    function Screen() {
      const [hidden, setHidden] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setHidden((value) => !value)}>
            Flip
          </button>
          <Activity mode={hidden ? "hidden" : "visible"}>
            <InventoryList />
          </Activity>
        </>
      );
    }
    const { user } = renderWithStore(<Screen />, { pointerEventsCheck: 0 });
    await screen.findByRole("link", { name: "Thobe" });
    await user.click(screen.getByRole("button", { name: "Add stock to Thobe, M / White" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Current 5"));
    await user.type(screen.getByLabelText("How many to add"), "1{Enter}");

    // Away and back while it is still saving.
    const flip = screen.getByText("Flip");
    await user.click(flip);
    await user.click(flip);
    await screen.findByRole("link", { name: "Thobe" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add stock to Thobe, M / White" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Add stock to Attar" }));
    release();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Add stock to Thobe, M / White", hidden: true })).toBeEnabled(),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("Attar");
  });
});

function manyRows() {
  const queries: string[] = [];
  server.use(
    http.get(api("/admin/categories"), () => HttpResponse.json([])),
    http.get(api("/admin/inventory"), ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json({ items: [thobe], page: 1, pageSize: 20, total: 60 });
    }),
  );
  return queries;
}

describe("InventoryList filters in the address", () => {
  it("opens already filtered as the address asks, with one request", async () => {
    window.history.replaceState(null, "", "/inventory?state=low&active=true&q=AZ-1");
    const queries = manyRows();
    renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });

    expect(screen.getByLabelText("Stock level")).toHaveValue("low");
    expect(screen.getByLabelText("On the website")).toHaveValue("true");
    expect(screen.getByLabelText("Search by name or item code")).toHaveValue("AZ-1");
    expect(queries).toEqual(["?page=1&pageSize=20&q=AZ-1&state=low&active=true"]);
  });

  it("keeps the address in step with the filters, without new history entries", async () => {
    const queries = manyRows();
    const { user } = renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });
    const entries = window.history.length;

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(queries.at(-1)).toContain("page=2"));
    await user.selectOptions(screen.getByLabelText("Stock level"), "Sold out");
    expect(window.location.search).toBe("?state=sold_out");
    await waitFor(() => expect(queries.at(-1)).toBe("?page=1&pageSize=20&state=sold_out"));

    const box = screen.getByLabelText("Search by name or item code");
    await user.type(box, "white ");
    await waitFor(() => expect(window.location.search).toBe("?q=white&state=sold_out"));
    // The space typed before the next word stays.
    expect(box).toHaveValue("white ");
    await user.type(box, "cap");
    await waitFor(() => expect(window.location.search).toBe("?q=white+cap&state=sold_out"));
    expect(window.history.length).toBe(entries);
  });

  it("follows the address when it changes under the screen", async () => {
    window.history.replaceState(null, "", "/inventory?q=Att");
    const queries = manyRows();
    const { user } = renderWithStore(<InventoryList />);
    await screen.findByRole("link", { name: "Thobe" });
    const box = screen.getByLabelText("Search by name or item code");

    act(() => window.history.replaceState(null, "", "/inventory?state=low"));
    expect(box).toHaveValue("");
    await waitFor(() => expect(queries.at(-1)).toBe("?page=1&pageSize=20&state=low"));
    // The old search does not write itself back.
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(window.location.search).toBe("?state=low");
    await user.type(box, "x");
    await waitFor(() => expect(window.location.search).toBe("?q=x&state=low"));
  });
});
