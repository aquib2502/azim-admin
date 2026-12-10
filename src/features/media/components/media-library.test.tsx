import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { Media } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { MediaLibrary } from "./media-library";

const image = (id: string, alt: string): Media => ({ id, path: `/media/${id}.webp`, alt, width: 800, height: 600 });

describe("MediaLibrary", () => {
  it("says what to do when there are no images, and what files are accepted", async () => {
    server.use(http.get(api("/admin/media"), () => HttpResponse.json([])));
    renderWithStore(<MediaLibrary />);
    expect(await screen.findByText("No images yet. Add one with Upload images.")).toBeInTheDocument();
    expect(screen.getByText(/JPEG, PNG or WebP, up to 8 MB each/)).toBeInTheDocument();
  });

  it("offers another try when the list cannot load", async () => {
    let fail = true;
    server.use(
      http.get(api("/admin/media"), () =>
        fail ? HttpResponse.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }) : HttpResponse.json([]),
      ),
    );
    const { user } = renderWithStore(<MediaLibrary />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on the server");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/No images yet/)).toBeInTheDocument();
  });

  it("shows 24 images a page", async () => {
    server.use(
      http.get(api("/admin/media"), () =>
        HttpResponse.json(Array.from({ length: 30 }, (_, index) => image(`m${index}`, `Picture ${index}`))),
      ),
    );
    const { user } = renderWithStore(<MediaLibrary />);
    expect(await screen.findByText("1–24 of 30")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("25–30 of 30")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Picture 29" })).toBeInTheDocument();
  });

  it("uploads each chosen file and shows it", async () => {
    const items: Media[] = [];
    server.use(
      http.get(api("/admin/media"), () => HttpResponse.json(items)),
      http.post(api("/admin/media"), () => {
        const added = image(`m${items.length}`, `Upload ${items.length + 1}`);
        items.unshift(added);
        return HttpResponse.json(added, { status: 201 });
      }),
    );
    const { user } = renderWithStore(<MediaLibrary />);
    await screen.findByText(/No images yet/);

    await user.upload(screen.getByLabelText("Image files"), [
      new File(["x"], "one.jpg", { type: "image/jpeg" }),
      new File(["y"], "two.png", { type: "image/png" }),
    ]);

    expect(await screen.findByRole("button", { name: "Edit Upload 2" })).toBeInTheDocument();
    expect(items).toHaveLength(2);
  });

  it("saves a new description", async () => {
    let items = [image("m1", "")];
    let sent: unknown;
    server.use(
      http.get(api("/admin/media"), () => HttpResponse.json(items)),
      http.patch(api("/admin/media/m1"), async ({ request }) => {
        sent = await request.json();
        items = [image("m1", "White knitted cap")];
        return HttpResponse.json(items[0]);
      }),
    );
    const { user } = renderWithStore(<MediaLibrary />);
    await user.click(await screen.findByRole("button", { name: "Edit image with no description" }));

    await user.type(screen.getByLabelText("Description"), "White knitted cap");
    await user.click(screen.getByRole("button", { name: "Save description" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual({ alt: "White knitted cap" });
    expect(await screen.findByRole("button", { name: "Edit White knitted cap" })).toBeInTheDocument();
  });

  it("shows the server's explanation when an image in use cannot be deleted", async () => {
    server.use(
      http.get(api("/admin/media"), () => HttpResponse.json([image("m1", "White cap")])),
      http.delete(api("/admin/media/m1"), () =>
        HttpResponse.json(
          { error: { code: "IN_USE", message: 'This image is used by category "Prayer Caps". Remove it there first' } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderWithStore(<MediaLibrary />);
    await user.click(await screen.findByRole("button", { name: "Edit White cap" }));
    await user.click(screen.getByRole("button", { name: "Delete image" }));
    const confirm = screen.getByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await within(confirm).findByRole("alert")).toHaveTextContent(
      'This image is used by category "Prayer Caps". Remove it there first',
    );
  });
});
