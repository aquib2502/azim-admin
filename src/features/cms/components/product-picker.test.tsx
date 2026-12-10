import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Id } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { category, product } from "../test-data";
import { ProductPicker } from "./product-picker";

const items = [product("a"), product("b"), product("c", { active: false })];

beforeEach(() => {
  server.use(
    http.get(api("/admin/categories"), () => HttpResponse.json([category("c1")])),
    http.get(api("/admin/products"), () => HttpResponse.json({ items, page: 1, pageSize: 20, total: 3 })),
    http.get(api("/admin/products/:id"), ({ params }) => {
      const found = items.find((item) => item.id === params.id);
      return found
        ? HttpResponse.json(found)
        : HttpResponse.json({ error: { code: "NOT_FOUND", message: "Product not found" } }, { status: 404 });
    }),
  );
});

function Harness({ initial = [], onChange }: { initial?: Id[]; onChange: (ids: Id[]) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <ProductPicker
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe("ProductPicker", () => {
  it("keeps the order products were chosen in, and does not offer one twice", async () => {
    const onChange = vi.fn();
    const { user } = renderWithStore(<Harness onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Add products" }));
    await user.click(await screen.findByRole("button", { name: "Add Product b" }));
    await user.click(screen.getByRole("button", { name: "Add Product a" }));
    expect(onChange).toHaveBeenLastCalledWith(["b", "a"]);
    expect(screen.getByRole("button", { name: "Product b is already chosen" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(await screen.findByRole("button", { name: "Move Product a up" }));
    expect(onChange).toHaveBeenLastCalledWith(["a", "b"]);
    await user.click(screen.getByRole("button", { name: "Remove Product a" }));
    expect(onChange).toHaveBeenLastCalledWith(["b"]);
  });

  it("marks switched-off products as hidden and deleted ones for removal", async () => {
    renderWithStore(<Harness initial={["c", "gone"]} onChange={() => {}} />);
    const rows = screen.getAllByRole("listitem");
    expect(await within(rows[0]).findByText("Hidden on the website: switched off")).toBeInTheDocument();
    expect(await within(rows[1]).findByText("Deleted. It is removed when you save.")).toBeInTheDocument();
  });

  it("stops at the most the section takes", async () => {
    const { user } = renderWithStore(<ProductPicker value={["a"]} max={1} onChange={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Add products" }));
    expect(await screen.findByRole("button", { name: "Add Product b" })).toBeDisabled();
  });
});
