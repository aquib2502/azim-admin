import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { Category } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { CategoryList } from "./category-list";

const category = (id: string, name: string, order: number): Category => ({
  id,
  name,
  shortName: name,
  slug: name.toLowerCase(),
  description: "",
  image: null,
  imageDisplay: "cover",
  order,
  active: true,
  sizeGuide: null,
});

const three = () => [category("a", "Books", 0), category("b", "Caps", 1), category("c", "Thobes", 2)];
const names = () => screen.getAllByRole("link", { name: /^(Books|Caps|Thobes)$/ }).map((link) => link.textContent);

describe("CategoryList", () => {
  it("sends the full list of ids when a category is moved", async () => {
    let list = three();
    let sent: unknown;
    server.use(
      http.get(api("/admin/categories"), () => HttpResponse.json(list)),
      http.put(api("/admin/categories/order"), async ({ request }) => {
        sent = await request.json();
        const { ids } = sent as { ids: string[] };
        list = ids.map((id) => list.find((item) => item.id === id)!);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderWithStore(<CategoryList />);
    await screen.findByRole("link", { name: "Books" });
    expect(screen.getByRole("button", { name: "Move Books up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Thobes down" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Move Thobes up" }));

    await waitFor(() => expect(sent).toEqual({ ids: ["a", "c", "b"] }));
    await waitFor(() => expect(names()).toEqual(["Books", "Thobes", "Caps"]));
  });

  it("puts the order back and says why when the move is refused", async () => {
    server.use(
      http.get(api("/admin/categories"), () => HttpResponse.json(three())),
      http.put(api("/admin/categories/order"), () =>
        HttpResponse.json(
          { error: { code: "VALIDATION", message: "Invalid input", fields: { ids: "List every category exactly once" } } },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderWithStore(<CategoryList />);
    await screen.findByRole("link", { name: "Books" });
    await user.click(screen.getByRole("button", { name: "Move Caps up" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The categories had changed");
    await waitFor(() => expect(names()).toEqual(["Books", "Caps", "Thobes"]));
  });

  it("switches a category off with only that field", async () => {
    let list = three();
    let sent: unknown;
    server.use(
      http.get(api("/admin/categories"), () => HttpResponse.json(list)),
      http.patch(api("/admin/categories/b"), async ({ request }) => {
        sent = await request.json();
        list = list.map((item) => (item.id === "b" ? { ...item, active: false } : item));
        return HttpResponse.json(list[1]);
      }),
    );
    const { user } = renderWithStore(<CategoryList />);
    const toggle = await screen.findByRole("switch", { name: "Show Caps on the website" });
    await user.click(toggle);

    await waitFor(() => expect(sent).toEqual({ active: false }));
    await waitFor(() => expect(toggle).not.toBeChecked());
  });

  it("shows the server's explanation when a category with products cannot be deleted", async () => {
    server.use(
      http.get(api("/admin/categories"), () => HttpResponse.json(three())),
      http.delete(api("/admin/categories/a"), () =>
        HttpResponse.json(
          { error: { code: "IN_USE", message: "This category has products and cannot be deleted" } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderWithStore(<CategoryList />);
    await user.click(await screen.findByRole("button", { name: "Delete Books" }));
    const confirm = screen.getByRole("alertdialog", { name: "Delete the category Books?" });
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await within(confirm).findByRole("alert")).toHaveTextContent(
      "This category has products and cannot be deleted",
    );
  });
});
