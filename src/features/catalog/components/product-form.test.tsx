import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Activity, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LeaveGuardProvider } from "@/components/layout/leave-guard";
import type { Category, Colour, Product, ProductInput, ProductUpdate, Variant } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { productApi } from "../product-api";
import { ProductEditor } from "./product-editor";
import { ProductForm } from "./product-form";

const router = { push: vi.fn(), replace: vi.fn(), bfcacheId: "1" };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const thobes: Category = {
  id: "thobes",
  name: "Thobes",
  shortName: "Thobes",
  slug: "thobes",
  description: "",
  image: null,
  imageDisplay: "photo",
  order: 0,
  active: true,
  sizeGuide: { columns: ["Size", "Chest"], rows: [["56", "44"], ["52", "40"], ["54", "42"]] },
};
const white: Colour = { id: "white", name: "White", hex: "#ffffff" };
const black: Colour = { id: "black", name: "Black", hex: "#000000" };

const variant = (changes: Partial<Variant> = {}): Variant => ({
  id: "v1",
  size: "52",
  colour: white,
  sku: "AZ-AAAAAA",
  pricePaise: 150000,
  salePricePaise: null,
  lowStockThreshold: null,
  stockOnHand: 0,
  active: true,
  hasHistory: false,
  ...changes,
});

const product = (changes: Partial<Product> = {}): Product => ({
  id: "p1",
  title: "White thobe",
  slug: "white-thobe",
  description: "",
  categoryId: "thobes",
  active: true,
  featured: false,
  trackStock: false,
  version: 1,
  tags: [],
  needs: [],
  audiences: [],
  purposes: [],
  images: [],
  variants: [variant()],
  ...changes,
});

function serve() {
  server.use(
    http.get(api("/admin/categories"), () => HttpResponse.json([thobes])),
    http.get(api("/admin/colours"), () => HttpResponse.json([black, white])),
    http.get(api("/admin/media"), () => HttpResponse.json([])),
  );
}

const renderForm = (ui: React.ReactElement) => renderWithStore(<LeaveGuardProvider>{ui}</LeaveGuardProvider>);

// A long form: each test types a good deal, which is slow when every test file runs at once.
describe("ProductForm", { timeout: 20_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serve();
  });

  it("creates a thobe in 3 sizes and 2 colours, with exact paise and a discount, then opens it", async () => {
    let sent: ProductInput | undefined;
    server.use(
      http.post(api("/admin/products"), async ({ request }) => {
        sent = (await request.json()) as ProductInput;
        return HttpResponse.json(product({ id: "new-id" }), { status: 201 });
      }),
    );
    const { user } = renderForm(<ProductForm />);
    await user.type(screen.getByLabelText("Product name"), "White thobe");
    await user.selectOptions(screen.getByLabelText("Category"), "Thobes");

    // The size guide's sizes, in rising order.
    await user.click(await screen.findByRole("button", { name: /Use the size guide.s sizes: 52, 54, 56/ }));
    await user.click(screen.getByRole("checkbox", { name: "White" }));
    await user.click(screen.getByRole("checkbox", { name: "Black" }));
    await user.click(screen.getByRole("button", { name: "Create the list" }));
    // The blank starting row goes: asked first.
    await user.click(await screen.findByRole("button", { name: "Remove and create the list" }));
    expect(screen.getAllByRole("group", { name: /^Option \d/ })).toHaveLength(6);

    await user.type(screen.getAllByLabelText("Price (₹)")[0], "1,500.50");
    await user.click(screen.getByRole("button", { name: "Use for all" }));
    await user.type(screen.getByLabelText("Discount (%)"), "10");
    await user.click(screen.getByRole("button", { name: "Set sale prices" }));
    await user.click(screen.getByRole("button", { name: "Save product" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/products/new-id"));
    expect(sent?.variants.map((row) => [row.size, row.colourId])).toEqual([
      ["52", "black"],
      ["52", "white"],
      ["54", "black"],
      ["54", "white"],
      ["56", "black"],
      ["56", "white"],
    ]);
    expect(sent?.variants.every((row) => row.pricePaise === 150050 && row.salePricePaise === 135045)).toBe(true);
    expect(sent).not.toHaveProperty("slug");
    // Much typing and six rows of fields: slow under a full parallel run.
  }, 20_000);

  it("adds a colour from inside the form, ticks it, and does not save the product", async () => {
    const saved = vi.fn();
    const red: Colour = { id: "red", name: "Red", hex: "#c62828" };
    let colours = [black, white];
    server.use(
      http.post(api("/admin/products"), saved),
      http.get(api("/admin/colours"), () => HttpResponse.json(colours)),
      http.post(api("/admin/colours"), () => {
        colours = [...colours, red];
        return HttpResponse.json(red, { status: 201 });
      }),
    );
    const { user } = renderForm(<ProductForm />);
    await user.click(screen.getByRole("button", { name: "Add a colour" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Red" }));
    await user.click(within(dialog).getByRole("button", { name: "Add colour" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("checkbox", { name: "Red" })).toBeChecked();
    expect(saved).not.toHaveBeenCalled();
    expect(screen.queryByText("Some fields need attention. They are marked below.")).not.toBeInTheDocument();
  });

  it("checks prices before sending", async () => {
    const post = vi.fn();
    server.use(http.post(api("/admin/products"), post));
    const { user } = renderForm(<ProductForm />);
    await user.type(screen.getByLabelText("Product name"), "Cap");
    await user.selectOptions(screen.getByLabelText("Category"), "Thobes");
    await user.type(screen.getByLabelText("Price of option 1, in rupees"), "90.505");
    await user.type(screen.getByLabelText("Sale price of option 1, in rupees"), "100");
    await user.click(screen.getByRole("button", { name: "Save product" }));

    expect(
      await screen.findByText("Use rupees with up to two decimals, like 1250 or 1250.50", undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Some fields need attention. They are marked below.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  }, 15_000);

  it("sends the version, and after a stale save keeps the typing and saves on the newer copy", async () => {
    const sent: ProductUpdate[] = [];
    // Opened at version 1; switched off in another tab straight after.
    let current = product({ version: 1 });
    server.use(
      http.get(api("/admin/products/p1"), () => {
        const copy = current;
        current = { ...current, version: 2, active: false };
        return HttpResponse.json(copy);
      }),
      http.patch(api("/admin/products/p1"), async ({ request }) => {
        const body = (await request.json()) as ProductUpdate;
        sent.push(body);
        if (body.version !== current.version) {
          return HttpResponse.json(
            {
              error: {
                code: "CONFLICT",
                message: "This product was changed since you opened it. Reload it and make your change again",
              },
            },
            { status: 409 },
          );
        }
        current = { ...current, title: body.title, version: current.version + 1 };
        return HttpResponse.json(current);
      }),
    );
    const { user } = renderForm(<ProductEditor id="p1" />);
    const title = await screen.findByLabelText("Product name");
    await user.clear(title);
    await user.type(title, "White thobe, cotton");
    await user.click(screen.getByRole("button", { name: "Save product" }));

    expect(await screen.findByText(/This product was changed somewhere else/)).toBeInTheDocument();
    expect(sent[0].version).toBe(1);
    expect(title).toHaveValue("White thobe, cotton");

    await user.click(screen.getByRole("button", { name: "Bring in the newer copy" }));
    expect(title).toHaveValue("White thobe, cotton");
    // The change made elsewhere (switched off) is kept.
    expect(screen.getByRole("switch", { name: "Show on my website" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Save product" }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ version: 2, title: "White thobe, cotton", active: false });
    await waitFor(() => expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument());
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("fixes the size and colour of a variant with stock history, and offers to switch it off instead", async () => {
    const { user } = renderForm(
      <ProductForm product={product({ variants: [variant({ hasHistory: true }), variant({ id: "v2", size: "54" })] })} />,
    );
    const locked = await screen.findByRole("group", { name: "Option 1: 52 · White" });
    expect(within(locked).getByLabelText("Size of option 1")).toBeDisabled();
    expect(within(locked).getByLabelText("Colour of option 1")).toBeDisabled();
    for (const button of within(locked).getAllByRole("button", { name: /has stock history and cannot be removed/ })) {
      expect(button).toBeDisabled();
    }
    expect(within(locked).getByText(/Switch it off to stop selling it/)).toBeInTheDocument();
    expect(screen.getByText(/Items with stock history keep their size and colour/)).toBeInTheDocument();
    await user.click(within(locked).getByRole("switch", { name: "Sell 52 · White on the website" }));
    expect(within(locked).getByRole("switch", { name: "Sell 52 · White on the website" })).not.toBeChecked();

    const free = screen.getByRole("group", { name: "Option 2: 54 · White" });
    expect(within(free).getByLabelText("Size of option 2")).toBeEnabled();
  });

  it("keeps the order variants are moved into", async () => {
    let sent: ProductUpdate | undefined;
    server.use(
      http.patch(api("/admin/products/p1"), async ({ request }) => {
        sent = (await request.json()) as ProductUpdate;
        return HttpResponse.json(product({ version: 2 }));
      }),
    );
    const { user } = renderForm(
      <ProductForm product={product({ variants: [variant({ size: "XL" }), variant({ id: "v2", size: "S" })] })} />,
    );
    const down = await screen.findByRole("button", { name: "Move XL · White down" });
    await user.click(down);
    await user.click(screen.getByRole("button", { name: "Save product" }));
    await waitFor(() => expect(sent?.variants.map((row) => row.size)).toEqual(["S", "XL"]));
  });

  it("keeps what was typed when the session ends during a save, and saves on the second try", async () => {
    let attempt = 0;
    server.use(
      http.patch(api("/admin/products/p1"), async ({ request }) => {
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "Not logged in" } }, { status: 401 });
        }
        const body = (await request.json()) as ProductUpdate;
        return HttpResponse.json(product({ title: body.title, version: 2 }));
      }),
    );
    const { user, store } = renderForm(<ProductForm product={product()} />);
    const title = screen.getByLabelText("Product name");
    await user.clear(title);
    await user.type(title, "Ivory thobe");
    await user.click(screen.getByRole("button", { name: "Save product" }));

    expect(await screen.findByText(/You were logged out, so nothing was saved/)).toBeInTheDocument();
    expect(store.getState().ui.reauthRequired).toBe(true);
    expect(title).toHaveValue("Ivory thobe");
    expect(title).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Save product" }));
    await waitFor(() => expect(attempt).toBe(2));
    await waitFor(() => expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument());
  });

  it("puts the server's price refusal beside the price", async () => {
    server.use(
      http.patch(api("/admin/products/p1"), () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION",
              message: "Invalid input",
              fields: { "variants.0.salePricePaise": "Must be lower than the price" },
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderForm(<ProductForm product={product()} />);
    await user.click(screen.getByRole("button", { name: "Save product" }));
    expect(await screen.findByText("Must be lower than the price")).toBeInTheDocument();
    expect(screen.getByLabelText("Sale price of option 1, in rupees")).toHaveAttribute("aria-invalid", "true");
  });

  it("does not move the admin when a new product's save finishes after they left the screen", async () => {
    let release: () => void = () => {};
    server.use(
      http.post(api("/admin/products"), async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return HttpResponse.json(product({ id: "late" }), { status: 201 });
      }),
    );
    function Screens() {
      const [shown, setShown] = useState(true);
      return (
        <>
          <Activity mode={shown ? "visible" : "hidden"}>
            <ProductForm />
          </Activity>
          <button type="button" onClick={() => setShown(false)}>
            Go elsewhere
          </button>
        </>
      );
    }
    const { user } = renderForm(<Screens />);
    await user.type(screen.getByLabelText("Product name"), "Miswak");
    await user.selectOptions(screen.getByLabelText("Category"), "Thobes");
    await user.click(screen.getByRole("button", { name: "Save product" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save product" })).toBeDisabled());

    await user.click(screen.getByRole("button", { name: "Go elsewhere" }));
    await act(async () => release());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("starts counting stock with an opening quantity per variant, keeping unsaved typing", async () => {
    let tracked = false;
    let openings: unknown;
    const current = () =>
      product({ trackStock: tracked, version: tracked ? 2 : 1, variants: [variant(), variant({ id: "v2", size: "54" })] });
    server.use(
      http.get(api("/admin/products/p1"), () => HttpResponse.json(current())),
      http.put(api("/admin/products/p1/tracking"), async ({ request }) => {
        openings = ((await request.json()) as { openings: unknown }).openings;
        tracked = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderForm(<ProductForm product={current()} />);
    const title = screen.getByLabelText("Product name");
    await user.clear(title);
    await user.type(title, "Typed, not saved");

    await user.click(screen.getByRole("button", { name: "Start counting stock" }));
    const dialog = await screen.findByRole("dialog", { name: "Start counting stock" });
    const [first, second] = await within(dialog).findAllByRole("textbox");
    await user.clear(first);
    await user.type(first, "5");
    await user.clear(second);
    await user.type(second, "3");
    await user.click(within(dialog).getByRole("button", { name: "Start counting" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(openings).toEqual([
      { variantId: "v1", quantity: 5 },
      { variantId: "v2", quantity: 3 },
    ]);
    expect(await screen.findByText(/You are counting stock for this product/)).toBeInTheDocument();
    expect(title).toHaveValue("Typed, not saved");
    expect(screen.queryByText(/changed somewhere else/)).not.toBeInTheDocument();
  });

  it("keeps an edit draft that was hidden for more than a minute", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let reads = 0;
      server.use(
        http.get(api("/admin/products/p1"), async () => {
          reads += 1;
          // The read after showing again is slow, so a skeleton would have time to replace the form.
          if (reads > 1) await new Promise((resolve) => setTimeout(resolve, 2000));
          return HttpResponse.json(product());
        }),
      );
      function Screens() {
        const [shown, setShown] = useState(true);
        return (
          <>
            <Activity mode={shown ? "visible" : "hidden"}>
              <ProductEditor id="p1" />
            </Activity>
            <button type="button" onClick={() => setShown(!shown)}>
              Toggle
            </button>
          </>
        );
      }
      const { user } = renderWithStore(
        <LeaveGuardProvider>
          <Screens />
        </LeaveGuardProvider>,
        { advanceTimers: vi.advanceTimersByTime },
      );
      const title = await screen.findByLabelText("Product name");
      await user.clear(title);
      await user.type(title, "Draft title");
      await user.click(screen.getByRole("button", { name: "Toggle" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(61_000);
      });
      await user.click(screen.getByRole("button", { name: "Toggle" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(screen.getByLabelText("Product name")).toHaveValue("Draft title");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });
      expect(reads).toBe(2);
      expect(screen.getByLabelText("Product name")).toHaveValue("Draft title");
    } finally {
      vi.useRealTimers();
    }
  });

  it("lists what both sides changed after bringing in the newer copy", async () => {
    let current = product({ version: 1 });
    server.use(
      http.get(api("/admin/products/p1"), () => {
        const copy = current;
        current = { ...current, version: 2, title: "Theirs", variants: [variant({ pricePaise: 160000 })] };
        return HttpResponse.json(copy);
      }),
      http.patch(api("/admin/products/p1"), () =>
        HttpResponse.json({ error: { code: "CONFLICT", message: "This product was changed since you opened it" } }, { status: 409 }),
      ),
    );
    const { user } = renderForm(<ProductEditor id="p1" />);
    const title = await screen.findByLabelText("Product name");
    await user.clear(title);
    await user.type(title, "Mine");
    const price = screen.getByLabelText("Price of option 1, in rupees");
    await user.clear(price);
    await user.type(price, "1550");
    await user.click(screen.getByRole("button", { name: "Save product" }));
    await user.click(await screen.findByRole("button", { name: "Bring in the newer copy" }));

    expect(await screen.findByText("Product name: yours “Mine”, theirs “Theirs”. Yours is kept.")).toBeInTheDocument();
    expect(screen.getByText("52 · White, price: yours ₹1550, theirs ₹1600. Yours is kept.")).toBeInTheDocument();
  });

  it("keeps the list of conflicts through a later quiet re-read", async () => {
    let current = product({ version: 1 });
    let reads = 0;
    server.use(
      http.get(api("/admin/products/p1"), () => {
        reads += 1;
        const copy = current;
        current = { ...current, version: 2, title: "Theirs" };
        return HttpResponse.json(copy);
      }),
      http.patch(api("/admin/products/p1"), () =>
        HttpResponse.json({ error: { code: "CONFLICT", message: "This product was changed since you opened it" } }, { status: 409 }),
      ),
    );
    const { user, store } = renderForm(<ProductEditor id="p1" />);
    const title = await screen.findByLabelText("Product name");
    await user.clear(title);
    await user.type(title, "Mine");
    await user.click(screen.getByRole("button", { name: "Save product" }));
    await user.click(await screen.findByRole("button", { name: "Bring in the newer copy" }));
    const note = "Product name: yours “Mine”, theirs “Theirs”. Yours is kept.";
    expect(await screen.findByText(note)).toBeInTheDocument();

    // Only the stock changes; the form takes it quietly.
    current = { ...current, variants: [variant({ stockOnHand: 7 })] };
    const before = reads;
    act(() => {
      store.dispatch(productApi.util.invalidateTags([{ type: "Product", id: "p1" }]));
    });
    await waitFor(() => expect(reads).toBe(before + 1));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText(note)).toBeInTheDocument();
    expect(screen.getByLabelText("Product name")).toHaveValue("Mine");
  });

  it("does not quietly take a newer copy after counting starts if the product also changed elsewhere", async () => {
    let tracked = false;
    const current = () => product({ trackStock: tracked, version: tracked ? 3 : 1, title: tracked ? "Renamed elsewhere" : "White thobe" });
    server.use(
      http.get(api("/admin/products/p1"), () => HttpResponse.json(current())),
      http.put(api("/admin/products/p1/tracking"), () => {
        tracked = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderForm(<ProductEditor id="p1" />);
    const description = await screen.findByLabelText("Description");
    await user.type(description, "Typed here");
    await user.click(screen.getByRole("button", { name: "Start counting stock" }));
    const dialog = await screen.findByRole("dialog", { name: "Start counting stock" });
    await within(dialog).findByRole("textbox");
    await user.click(within(dialog).getByRole("button", { name: "Start counting" }));

    expect(await screen.findByText(/This product was changed somewhere else/)).toBeInTheDocument();
    expect(description).toHaveValue("Typed here");
    expect(screen.getByLabelText("Product name")).toHaveValue("White thobe");
  });

  it("puts back the size of a variant that gains stock history while its size was being changed", async () => {
    let tracked = false;
    const current = () =>
      product({ trackStock: tracked, version: tracked ? 2 : 1, variants: [variant({ hasHistory: tracked, stockOnHand: tracked ? 4 : 0 })] });
    let sent: ProductUpdate | undefined;
    server.use(
      http.get(api("/admin/products/p1"), () => HttpResponse.json(current())),
      http.put(api("/admin/products/p1/tracking"), () => {
        tracked = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.patch(api("/admin/products/p1"), async ({ request }) => {
        sent = (await request.json()) as ProductUpdate;
        return HttpResponse.json(current());
      }),
    );
    const { user } = renderForm(<ProductEditor id="p1" />);
    const size = await screen.findByLabelText("Size of option 1");
    await user.clear(size);
    await user.type(size, "60");
    await user.click(screen.getByRole("button", { name: "Start counting stock" }));
    const dialog = await screen.findByRole("dialog", { name: "Start counting stock" });
    const [quantity] = await within(dialog).findAllByRole("textbox");
    await user.clear(quantity);
    await user.type(quantity, "4");
    await user.click(within(dialog).getByRole("button", { name: "Start counting" }));

    expect(await screen.findByText("52 · White now has stock history, so its size and colour were put back.")).toBeInTheDocument();
    expect(screen.getByLabelText("Size of option 1")).toHaveValue("52");
    expect(screen.getByLabelText("Size of option 1")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Save product" }));
    await waitFor(() => expect(sent?.variants[0]).toMatchObject({ id: "v1", size: "52", colourId: "white" }));
  });

  it("says the variants changed, above the list as read again, when the openings no longer match", async () => {
    let changed = false;
    const current = () => product({ variants: changed ? [variant(), variant({ id: "v2", size: "54" })] : [variant()] });
    server.use(
      http.get(api("/admin/products/p1"), () => HttpResponse.json(current())),
      http.put(api("/admin/products/p1/tracking"), () => {
        changed = true;
        return HttpResponse.json(
          { error: { code: "VALIDATION", message: "Invalid input", fields: { openings: "Name every variant" } } },
          { status: 400 },
        );
      }),
    );
    const { user } = renderForm(<ProductForm product={current()} />);
    await user.click(screen.getByRole("button", { name: "Start counting stock" }));
    const dialog = await screen.findByRole("dialog", { name: "Start counting stock" });
    await within(dialog).findByRole("textbox");
    await user.click(within(dialog).getByRole("button", { name: "Start counting" }));

    await waitFor(() => expect(within(dialog).getAllByRole("textbox")).toHaveLength(2));
    expect(await within(dialog).findByText(/sizes or colours changed while this was open/)).toBeInTheDocument();
  });
});
