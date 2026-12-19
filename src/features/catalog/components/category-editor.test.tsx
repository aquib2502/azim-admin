import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { CategoryEditor } from "./category-editor";

const router = { push: vi.fn(), replace: vi.fn(), bfcacheId: "1" };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const thobes: Category = {
  id: "t",
  name: "Thobes",
  shortName: "Thobes",
  slug: "thobes",
  description: "",
  image: null,
  imageDisplay: "cover",
  order: 4,
  active: true,
  sizeGuide: null,
};

function serve(categories: Category[] = [thobes]) {
  server.use(
    http.get(api("/admin/categories"), () => HttpResponse.json(categories)),
    http.get(api("/admin/media"), () => HttpResponse.json([])),
  );
}

describe("CategoryEditor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saves a size guide, sending only what changed", async () => {
    serve();
    let sent: unknown;
    server.use(
      http.patch(api("/admin/categories/t"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(thobes);
      }),
    );
    const { user } = renderWithStore(<CategoryEditor id="t" />);
    await user.click(await screen.findByRole("button", { name: "Add size guide" }));
    await user.type(screen.getByLabelText("Column 2 name"), "Chest");
    await user.type(screen.getByLabelText("Row 1, Size"), "52");
    await user.type(screen.getByLabelText("Row 1, Chest"), "44");
    await user.click(screen.getByRole("button", { name: "Save category" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/categories"));
    expect(sent).toEqual({ sizeGuide: { columns: ["Size", "Chest"], rows: [["52", "44"]] } });
  });

  it("asks for column names before sending", async () => {
    serve();
    const { user } = renderWithStore(<CategoryEditor id="t" />);
    await user.click(await screen.findByRole("button", { name: "Add size guide" }));
    await user.click(screen.getByRole("button", { name: "Save category" }));

    expect(await screen.findByText("Name every column of the size guide, or remove the empty one.")).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("creates a category and shows the server's refusal beside the field", async () => {
    serve();
    let attempt = 0;
    let sent: unknown;
    server.use(
      http.post(api("/admin/categories"), async ({ request }) => {
        sent = await request.json();
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json(
            { error: { code: "CONFLICT", message: "A record with these values already exists" } },
            { status: 409 },
          );
        }
        return HttpResponse.json(thobes, { status: 201 });
      }),
    );
    const { user } = renderWithStore(<CategoryEditor />);
    await user.click(screen.getByRole("button", { name: "Save category" }));
    expect(await screen.findByText("Enter the name")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Category name"), "Kurtas");
    await user.type(screen.getByLabelText("Short name"), "Kurtas");
    await user.type(screen.getByLabelText("Link on website"), "thobes");
    await user.click(screen.getByRole("button", { name: "Save category" }));

    expect(await screen.findByText("Another category already uses this link.")).toBeInTheDocument();
    expect(screen.getByLabelText("Category name")).toHaveValue("Kurtas");
    expect(sent).toMatchObject({ name: "Kurtas", slug: "thobes", imageId: null, active: true });

    await user.click(screen.getByRole("button", { name: "Save category" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/categories"));
    // Nothing is left behind for the next new category.
    expect(screen.getByLabelText("Category name")).toHaveValue("");
  });

  it("does not blame the web address for any other conflict", async () => {
    serve();
    server.use(
      http.post(api("/admin/categories"), () =>
        HttpResponse.json(
          { error: { code: "CONFLICT", message: "A related record changed. Reload and try again" } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderWithStore(<CategoryEditor />);
    await user.type(screen.getByLabelText("Category name"), "Kurtas");
    await user.type(screen.getByLabelText("Short name"), "Kurtas");
    await user.click(screen.getByRole("button", { name: "Save category" }));

    expect(await screen.findByText("A related record changed. Reload and try again")).toBeInTheDocument();
    expect(screen.getByLabelText("Link on website")).toHaveAttribute("aria-invalid", "false");
  });

  it("says so when the category no longer exists", async () => {
    serve([]);
    renderWithStore(<CategoryEditor id="gone" />);
    expect(await screen.findByText("This category no longer exists.")).toBeInTheDocument();
  });
});
