import { screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { Activity } from "react";
import { Provider } from "react-redux";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import type { InventoryRow, StockInput } from "@/lib/types";
import { sessionStarted } from "@/store/auth-slice";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { thobe } from "../test-rows";
import { StockDialog } from "./stock-dialog";

type Reply = () => Response | Promise<Response>;

const saved = (stockOnHand: number) => HttpResponse.json({ stockOnHand, movement: { id: "m1" } });
const refused = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message } }, { status });

/** The API: the row as it is now, and the answers to each stock request in turn. */
function backend(row: InventoryRow, ...replies: Reply[]) {
  const state = { row: { ...row }, sent: [] as StockInput[] };
  server.use(
    http.get(api("/admin/inventory"), () =>
      HttpResponse.json({ items: [state.row], page: 1, pageSize: 100, total: 1 }),
    ),
    http.post(api("/admin/inventory/v1/stock"), async ({ request }) => {
      state.sent.push((await request.json()) as StockInput);
      return (replies[state.sent.length - 1] ?? (() => saved(0)))();
    }),
  );
  return state;
}

const preview = () => screen.getByRole("status");
const ready = () => waitFor(() => expect(preview()).toHaveTextContent("Current 5"));

describe("StockDialog", () => {
  it("previews the new stock and offers the mode's reasons", async () => {
    backend(thobe);
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);
    await ready();
    expect(screen.getByRole("dialog")).toHaveTextContent("Thobe, M / White");

    await user.type(screen.getByLabelText("How many to add"), "3");
    expect(preview()).toHaveTextContent("Current 5 → New 8");
    expect(screen.getByRole("button", { name: "Add 3" })).toBeEnabled();
    const options = within(screen.getByLabelText("Why?")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["New stock arrived", "First count", "Fixing a mistake"]);
  });

  it.each([
    ["remove", ["removed", "damaged", "correction"]],
    ["set", ["correction", "opening"]],
  ] as const)("offers only the %s reasons", async (mode, values) => {
    backend(thobe);
    renderWithStore(<StockDialog variant={thobe} mode={mode} onClose={() => {}} />);
    const options = within(screen.getByLabelText("Why?")).getAllByRole("option") as HTMLOptionElement[];
    expect(options.map((option) => option.value)).toEqual(values);
  });

  it("reads the stock as it is now, not as the list last saw it", async () => {
    backend({ ...thobe, stockOnHand: 9 });
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);
    await waitFor(() => expect(preview()).toHaveTextContent("Current 9"));
    await user.type(screen.getByLabelText("How many to add"), "1");
    expect(preview()).toHaveTextContent("Current 9 → New 10");
  });

  it("blocks removing more than there is", async () => {
    const server_ = backend(thobe);
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="remove" onClose={() => {}} />);
    await ready();

    await user.type(screen.getByLabelText("How many to remove"), "6{Enter}");

    expect(screen.getByRole("dialog")).toHaveTextContent("Only 5 in stock, so 6 cannot be removed.");
    expect(screen.getByRole("button", { name: "Remove stock" })).toBeDisabled();
    expect(server_.sent).toEqual([]);
  });

  it("refuses a quantity that is not a whole number", async () => {
    const server_ = backend(thobe);
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);
    await ready();

    await user.type(screen.getByLabelText("How many to add"), "2.5{Enter}");

    expect(await screen.findByText("Enter a whole number, digits only.")).toBeInTheDocument();
    expect(server_.sent).toEqual([]);
  });

  it("saves once however often it is pressed, and cannot be closed meanwhile", async () => {
    const onClose = vi.fn();
    const server_ = backend(thobe, async () => {
      await delay(600);
      return saved(8);
    });
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={onClose} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3");

    await user.dblClick(screen.getByRole("button", { name: "Add 3" }));
    await user.type(screen.getByLabelText("How many to add"), "{Enter}");

    expect(screen.getByRole("button", { name: "Add 3" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(server_.sent).toHaveLength(1);
    expect(server_.sent[0]).toMatchObject({ mode: "add", quantity: 3, reason: "received" });
  });

  it("uses one request id per opening", async () => {
    const server_ = backend(thobe);
    for (let opening = 0; opening < 2; opening += 1) {
      const onClose = vi.fn();
      const view = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={onClose} />);
      await ready();
      await view.user.type(screen.getByLabelText("How many to add"), "1{Enter}");
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      view.unmount();
    }
    expect(server_.sent[0]!.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(server_.sent[1]!.requestId).not.toBe(server_.sent[0]!.requestId);
  });

  it("after a lost answer, locks the entry and sends exactly the same request again", async () => {
    const onClose = vi.fn();
    const server_ = backend(
      thobe,
      () => HttpResponse.error(),
      () => refused(429, "RATE_LIMITED", "Too many requests"),
      () => saved(8),
    );
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={onClose} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");

    expect(await screen.findByText(/may or may not have been saved/)).toBeInTheDocument();
    expect(screen.getByLabelText("How many to add")).toBeDisabled();
    expect(screen.getByLabelText("Why?")).toBeDisabled();
    await waitFor(() => expect(preview()).toHaveTextContent("The stock reads 5 now."));
    // The lost request did go in: the stock reads 8 now, and trying again must still be possible.
    server_.row.stockOnHand = 8;

    // Refused before the API could say anything about the first one: still not known.
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Too many requests")).toBeInTheDocument();
    expect(screen.getByLabelText("How many to add")).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(server_.sent).toHaveLength(3);
    expect(server_.sent[1]).toEqual(server_.sent[0]);
    expect(server_.sent[2]).toEqual(server_.sent[0]);
  });

  it("lets a refused entry be corrected and sent with the same id", async () => {
    const onClose = vi.fn();
    const server_ = backend(
      thobe,
      () => HttpResponse.json({ error: { code: "VALIDATION", message: "Invalid input", fields: { note: "Too long" } } }, { status: 400 }),
      () => saved(9),
    );
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={onClose} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");
    expect(await screen.findByText("Too long")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("How many to add"));
    await user.type(screen.getByLabelText("How many to add"), "4{Enter}");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(server_.sent[1]).toMatchObject({ quantity: 4, requestId: server_.sent[0]!.requestId });
  });

  it("reads the stock again and says so when it changed elsewhere", async () => {
    const server_ = backend(thobe, () => {
      server_.row.stockOnHand = 1;
      return refused(409, "INSUFFICIENT_STOCK", "Only 1 in stock");
    });
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="remove" onClose={() => {}} />);
    await ready();
    await user.type(screen.getByLabelText("How many to remove"), "4{Enter}");

    expect(await screen.findByText(/Not saved\. The stock changed while this was open/)).toBeInTheDocument();
    await waitFor(() => expect(preview()).toHaveTextContent("Current 1"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Only 1 in stock, so 4 cannot be removed.");
  });

  it("starts a new request only after the server says the first was already saved", async () => {
    const server_ = backend(thobe, () => refused(409, "CONFLICT", "This request id was already used"));
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");

    expect(await screen.findByText(/An earlier try was already saved/)).toBeInTheDocument();
    expect(screen.getByLabelText("How many to add")).toHaveValue("");
    await waitFor(() => expect(screen.getByRole("button", { name: "Add stock" })).toBeInTheDocument());
    await user.type(screen.getByLabelText("How many to add"), "2");
    await waitFor(() => expect(screen.getByRole("button", { name: "Add 2" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Add 2" }));
    await waitFor(() => expect(server_.sent).toHaveLength(2));
    expect(server_.sent[1]!.requestId).not.toBe(server_.sent[0]!.requestId);
  });

  it("cannot save while the current stock is unknown", async () => {
    server.use(http.get(api("/admin/inventory"), () => HttpResponse.error()));
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);

    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");
    expect(screen.getByRole("button", { name: "Add stock" })).toBeDisabled();
  });

  it.each([
    ["3", "Set to 3"],
    // The same as the figure read at opening, which is no longer the stock.
    ["5", "Set to 5"],
  ])("stops when the stock moved while open, and sets %s only on another press", async (typed, button) => {
    const server_ = backend(thobe, () => saved(Number(typed)));
    const onClose = vi.fn();
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="set" onClose={onClose} />);
    await ready();
    await user.type(screen.getByLabelText("How many there really are"), typed);
    server_.row.stockOnHand = 8;

    await user.click(screen.getByRole("button", { name: button }));

    expect(await screen.findByText(/it is now 8, not 5/)).toBeInTheDocument();
    expect(preview()).toHaveTextContent(`Current 8 → New ${typed}`);
    expect(server_.sent).toEqual([]);
    await user.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(server_.sent).toHaveLength(1);
    expect(server_.sent[0]).toMatchObject({ mode: "set", quantity: Number(typed) });
  });

  it("records nothing when the figure set is still the stock", async () => {
    const server_ = backend(thobe);
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="set" onClose={() => {}} />);
    await ready();
    await user.type(screen.getByLabelText("How many there really are"), "5");

    await user.click(screen.getByRole("button", { name: "Set to 5" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Set to 5" })).toBeEnabled());
    expect(screen.getByText("The stock is already 5.")).toBeInTheDocument();
    expect(server_.sent).toEqual([]);
  });

  it("sends nothing and shows no figure when the stock cannot be read again", async () => {
    const server_ = backend(thobe);
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3");
    server.use(http.get(api("/admin/inventory"), () => HttpResponse.error()));

    await user.click(screen.getByRole("button", { name: "Add 3" }));

    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument();
    expect(preview()).toHaveTextContent("Current stock unknown");
    expect(screen.getByRole("button", { name: "Add stock" })).toBeDisabled();
    expect(server_.sent).toEqual([]);
  });

  it("does not pass off the figure from before a lost save as the stock now", async () => {
    backend(thobe, () => {
      server.use(http.get(api("/admin/inventory"), () => HttpResponse.error()));
      return HttpResponse.error();
    });
    const { user } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={() => {}} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");

    await waitFor(() => expect(preview()).toHaveTextContent("The stock cannot be read."));
    expect(preview()).not.toHaveTextContent("5");
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });

  /** True when closing or reloading the tab would make the browser ask first. */
  const asksBeforeUnload = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("asks before a reload while saving or unsure, but not when the panel forces one", async () => {
    backend(
      thobe,
      async () => {
        await delay(300);
        return HttpResponse.error();
      },
      () => saved(8),
    );
    const onClose = vi.fn();
    const { user, store } = renderWithStore(<StockDialog variant={thobe} mode="add" onClose={onClose} />);
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3");
    expect(asksBeforeUnload()).toBe(false);

    await user.click(screen.getByRole("button", { name: "Add 3" }));
    expect(asksBeforeUnload()).toBe(true);
    await screen.findByText(/may or may not have been saved/);
    expect(asksBeforeUnload()).toBe(true);

    store.dispatch(sessionStarted({ user: { id: "u2", email: "other@example.com" }, csrfToken: "t2" }));
    expect(asksBeforeUnload()).toBe(false);
  });

  /** A dialog on a screen that can be left, as Next hides it. */
  const hideable = () => {
    const screenAt = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <StockDialog variant={thobe} mode="add" onClose={() => {}} />
      </Activity>
    );
    const view = renderWithStore(screenAt("visible"));
    const hide = () => view.rerender(<Provider store={view.store}>{screenAt("hidden")}</Provider>);
    return { ...view, hide };
  };

  const WARNING = "Thobe, M / White: the stock change may or may not have been saved. Check Stock history before entering it again.";

  it("still warns when its screen is left after a lost answer", async () => {
    const warned = vi.spyOn(toast, "error");
    backend(thobe, () => HttpResponse.error());
    const { user, hide } = hideable();
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");
    await screen.findByText(/may or may not have been saved\. Try again/);
    expect(warned).not.toHaveBeenCalled();

    hide();

    expect(warned).toHaveBeenCalledWith(WARNING, expect.objectContaining({ duration: 20_000 }));
  });

  it("does not warn once a retry has saved it", async () => {
    const warned = vi.spyOn(toast, "error");
    backend(thobe, () => HttpResponse.error(), () => saved(8));
    const { user, hide } = hideable();
    await ready();
    await user.type(screen.getByLabelText("How many to add"), "3{Enter}");
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByText(/may or may not have been saved/)).not.toBeInTheDocument());

    hide();

    expect(warned).not.toHaveBeenCalled();
  });
});
