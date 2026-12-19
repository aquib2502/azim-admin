import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { Colour } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { ColourList } from "./colour-list";

const black: Colour = { id: "k", name: "Black", hex: "#000000" };

describe("ColourList", () => {
  it("shows the server's explanation when a colour in use cannot be deleted", async () => {
    server.use(
      http.get(api("/admin/colours"), () => HttpResponse.json([black])),
      http.delete(api("/admin/colours/k"), () =>
        HttpResponse.json(
          { error: { code: "IN_USE", message: "This colour is used by a product and cannot be deleted" } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderWithStore(<ColourList />);
    await user.click(await screen.findByRole("button", { name: "Delete Black" }));
    const confirm = screen.getByRole("alertdialog", { name: "Delete the colour Black?" });
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await within(confirm).findByRole("alert")).toHaveTextContent(
      "This colour is used by a product and cannot be deleted",
    );
  });

  it("adds a colour, tidying the code, and starts empty the next time", async () => {
    let colours: Colour[] = [];
    let sent: unknown;
    server.use(
      http.get(api("/admin/colours"), () => HttpResponse.json(colours)),
      http.post(api("/admin/colours"), async ({ request }) => {
        sent = await request.json();
        colours = [{ id: "w", name: "White", hex: "#ffffff" }];
        return HttpResponse.json(colours[0], { status: 201 });
      }),
    );
    const { user } = renderWithStore(<ColourList />);
    expect(await screen.findByText("No colours yet. Add one with Add colour.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add colour" }));
    await user.type(screen.getByLabelText("Name"), "White");
    await user.type(screen.getByLabelText("Exact shade"), "FFFFFF");
    await user.click(screen.getByRole("button", { name: "Add colour" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual({ name: "White", hex: "#ffffff" });
    expect(await screen.findByText("White")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add colour" }));
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByLabelText("Exact shade")).toHaveValue("");
  });

  it("puts a duplicate name beside the name", async () => {
    server.use(
      http.get(api("/admin/colours"), () => HttpResponse.json([black])),
      http.post(api("/admin/colours"), () =>
        HttpResponse.json(
          { error: { code: "CONFLICT", message: "A record with these values already exists" } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderWithStore(<ColourList />);
    await user.click(await screen.findByRole("button", { name: "Add colour" }));
    await user.type(screen.getByLabelText("Name"), "Black");
    await user.type(screen.getByLabelText("Exact shade"), "#111111");
    await user.click(screen.getByRole("button", { name: "Add colour" }));

    expect(await screen.findByText("There is already a colour with this name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Name")).toHaveValue("Black");
  });

  it("does not send a code that is not a colour", async () => {
    server.use(http.get(api("/admin/colours"), () => HttpResponse.json([])));
    const { user } = renderWithStore(<ColourList />);
    await user.click(await screen.findByRole("button", { name: "Add colour" }));
    await user.type(screen.getByLabelText("Name"), "Sand");
    await user.type(screen.getByLabelText("Exact shade"), "sand");
    await user.click(screen.getByRole("button", { name: "Add colour" }));

    expect(await screen.findByText("Tap a colour, or type a code like #1a2b3c.")).toBeInTheDocument();
  });
});
