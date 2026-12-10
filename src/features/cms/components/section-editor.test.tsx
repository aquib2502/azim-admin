import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { category, product } from "../test-data";
import { SectionEditor } from "./section-editor";

const notFound = () => HttpResponse.json({ error: { code: "NOT_FOUND", message: "Product not found" } }, { status: 404 });

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), bfcacheId: "1" }) }));

beforeEach(() => {
  server.use(
    http.get(api("/admin/categories"), () => HttpResponse.json([category("c1")])),
    http.get(api("/admin/media"), () => HttpResponse.json([])),
    http.get(api("/admin/pages"), () => HttpResponse.json([])),
    http.get(api("/admin/products/:id"), ({ params }) =>
      params.id === "gone" ? notFound() : HttpResponse.json(product(String(params.id))),
    ),
  );
});

describe("SectionEditor", () => {
  it("drops deleted products before saving and says so", async () => {
    const onSave = vi.fn(async (content) => content);
    const { user } = renderWithStore(
      <SectionEditor value={{ type: "product_row", content: { heading: "Featured", productIds: ["gone", "a"] } }} onSave={onSave} />,
    );
    await user.click(screen.getByRole("button", { name: "Save section" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ heading: "Featured", productIds: ["a"] }, ["1 deleted product was removed."]));
    expect(await screen.findByText("1 deleted product was removed.")).toBeInTheDocument();
  });

  it("saves nothing when it cannot check what still exists", async () => {
    server.use(http.get(api("/admin/products/:id"), () => HttpResponse.error()));
    const onSave = vi.fn(async (content) => content);
    const { user } = renderWithStore(
      <SectionEditor value={{ type: "product_row", content: { heading: "Featured", productIds: ["a"] } }} onSave={onSave} />,
    );
    await user.click(screen.getByRole("button", { name: "Save section" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("changes a headline and the turn in seconds, and shows the API's field message", async () => {
    const onSave = vi.fn().mockRejectedValueOnce({
      status: 400,
      data: { error: { code: "VALIDATION", message: "Invalid input", fields: { "content.rotateMs": "Too fast", "": "Whole form" } } },
    });
    const link = { label: "Shop", href: "/products" };
    const content = {
      headline: [{ text: "Old", style: "strong" as const }],
      text: "",
      primary: link,
      secondary: link,
      rotateMs: 3000,
      slides: [],
    };
    const { user } = renderWithStore(<SectionEditor value={{ type: "hero", content }} onSave={onSave} />);
    await user.clear(screen.getByLabelText("Line 1"));
    await user.type(screen.getByLabelText("Line 1"), "New");
    await user.clear(screen.getByLabelText("Seconds on each product"));
    await user.type(screen.getByLabelText("Seconds on each product"), "4");
    await user.click(screen.getByRole("button", { name: "Save section" }));

    expect(await screen.findByText("Too fast")).toBeInTheDocument();
    expect(screen.getByText("Whole form")).toBeInTheDocument();
    expect(onSave).toHaveBeenCalledWith({ ...content, headline: [{ text: "New", style: "strong" }], rotateMs: 4000 }, []);
    expect(screen.getByLabelText("Line 1")).toHaveValue("New");
  });

  it("offers link choices that fill in the address", async () => {
    const onSave = vi.fn(async (value) => value);
    const content = { sectionHeading: "More", heading: "Books", text: "", button: { label: "Go", href: "" }, mediaIds: [] };
    const { user } = renderWithStore(<SectionEditor value={{ type: "collection_banner", content }} onSave={onSave} />);
    await user.selectOptions(screen.getByLabelText("Goes to"), "category");
    await user.selectOptions(await screen.findByLabelText("Category"), "c1");
    await user.click(screen.getByRole("button", { name: "Save section" }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ button: { label: "Go", href: "/products?category=c1" } }), []),
    );
  });

  // Each of these passes through, or lands on, an address that has a ready-made choice.
  it.each([
    ["a saved custom link", "#categories", "Link", "/products/some-slug", "/products/some-slug"],
    ["a link that starts like a page", "#categories", "Link", "/about-us", "/about-us"],
    ["a saved search", "/products?q=namaz", "Search for", "dua", "/products?q=dua"],
  ])("keeps the input while %s is retyped", async (_name, saved, label, typed, href) => {
    const onSave = vi.fn(async (value) => value);
    const content = { sectionHeading: "More", heading: "Books", text: "", button: { label: "Go", href: saved }, mediaIds: [] };
    const { user } = renderWithStore(<SectionEditor value={{ type: "collection_banner", content }} onSave={onSave} />);
    const input = screen.getByLabelText(label);
    await user.clear(input);
    await user.type(input, typed);
    expect(input).toBeInTheDocument();
    expect(input).toHaveValue(typed);
    await user.click(screen.getByRole("button", { name: "Save section" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ button: { label: "Go", href } }), []));
  });

  it("keeps typing when the saved copy changes elsewhere, and says so", async () => {
    const value = (heading: string) => ({ type: "recommend_teaser" as const, content: { heading, text: "" } });
    const onSave = vi.fn(async (content) => content);
    const { Provider } = await import("react-redux");
    const { rerender, store, user } = renderWithStore(<SectionEditor value={value("Old")} onSave={onSave} />);
    await user.type(screen.getByLabelText("Heading"), " mine");
    rerender(
      <Provider store={store}>
        <SectionEditor value={value("Theirs")} onSave={onSave} />
      </Provider>,
    );
    expect(screen.getByLabelText("Heading")).toHaveValue("Old mine");
    expect(screen.getByText(/changed somewhere else/)).toBeInTheDocument();
  });
});
