import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { Id, Media } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { MediaPicker } from "./media-picker";

const image = (id: string, alt: string): Media => ({ id, path: `/media/${id}.webp`, alt, width: 800, height: 600 });

function serveLibrary() {
  const items = [image("m1", "White cap"), image("m2", "Black cap"), image("m3", "Attar bottle")];
  server.use(http.get(api("/admin/media"), () => HttpResponse.json(items)));
  return items;
}

const jpeg = (name: string) => new File(["x"], name, { type: "image/jpeg" });

/**
 * Uploads answered one at a time, when the test says so: `answer()` stores the next file as
 * "Upload n", `answer("why")` refuses it.
 */
function heldUploads(items: Media[]) {
  const waiting: ((refusal?: string) => void)[] = [];
  let sent = 0;
  server.use(
    http.post(api("/admin/media"), async () => {
      const number = ++sent;
      const refusal = await new Promise<string | undefined>((resolve) => waiting.push(resolve));
      if (refusal) {
        return HttpResponse.json(
          { error: { code: "VALIDATION", message: "Invalid input", fields: { file: refusal } } },
          { status: 400 },
        );
      }
      const added = image(`new${number}`, `Upload ${number}`);
      items.unshift(added);
      return HttpResponse.json(added, { status: 201 });
    }),
  );
  return {
    sent: () => sent,
    async answer(refusal?: string) {
      await waitFor(() => expect(waiting).not.toHaveLength(0));
      waiting.shift()!(refusal);
    },
  };
}

function Harness(props: { multiple?: boolean; max?: number; initial?: Id[] }) {
  const [value, setValue] = useState<Id[]>(props.initial ?? []);
  return (
    <>
      <MediaPicker multiple={props.multiple} max={props.max} value={value} onChange={setValue} />
      <output>{value.join(",")}</output>
    </>
  );
}

const output = (container: HTMLElement) => container.querySelector("output")!.textContent;
const tile = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });
const findTile = async (name: string) =>
  within(await screen.findByRole("dialog")).findByRole("button", { name });

describe("MediaPicker", () => {
  it("honours max", async () => {
    serveLibrary();
    const { user, container } = renderWithStore(<Harness multiple max={2} />);
    await user.click(screen.getByRole("button", { name: "Choose images" }));

    await user.click(await findTile("White cap"));
    await user.click(tile("Black cap"));
    expect(tile("White cap")).toHaveAttribute("aria-pressed", "true");
    expect(tile("Attar bottle")).toBeDisabled();
    expect(screen.getByText("2 of 2 chosen. Remove one to choose another.")).toBeInTheDocument();

    await user.click(tile("White cap"));
    expect(tile("Attar bottle")).toBeEnabled();
    await user.click(tile("Attar bottle"));
    await user.click(screen.getByRole("button", { name: "Use selected" }));

    // In the order they were chosen.
    expect(output(container)).toBe("m2,m3");
  });

  it("replaces the one image when it takes only one", async () => {
    serveLibrary();
    const { user, container } = renderWithStore(<Harness initial={["m1"]} />);
    await user.click(screen.getByRole("button", { name: "Change image" }));

    await user.click(await findTile("Black cap"));
    expect(tile("White cap")).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Use selected" }));

    expect(output(container)).toBe("m2");
  });

  it("changes nothing on Cancel, and starts from the value again when reopened", async () => {
    serveLibrary();
    const { user, container } = renderWithStore(<Harness initial={["m1"]} />);
    await user.click(screen.getByRole("button", { name: "Change image" }));
    await user.click(await findTile("Black cap"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(output(container)).toBe("m1");

    await user.click(screen.getByRole("button", { name: "Change image" }));
    expect(await findTile("White cap")).toHaveAttribute("aria-pressed", "true");
    expect(tile("Black cap")).toHaveAttribute("aria-pressed", "false");
  });

  it("removes a chosen image from outside the dialog", async () => {
    serveLibrary();
    const { user, container } = renderWithStore(<Harness multiple initial={["m1", "m2"]} />);
    await user.click(await screen.findByRole("button", { name: "Remove White cap" }));
    expect(output(container)).toBe("m2");
  });

  it("refuses a HEIC photo before sending it, and says why", async () => {
    serveLibrary();
    let uploads = 0;
    server.use(
      http.post(api("/admin/media"), () => {
        uploads += 1;
        return HttpResponse.json(image("m9", ""), { status: 201 });
      }),
    );
    const { user } = renderWithStore(<Harness />, { applyAccept: false });
    await user.click(screen.getByRole("button", { name: "Choose image" }));
    await findTile("White cap");

    await user.upload(screen.getByLabelText("Image files"), new File(["x"], "IMG_1.HEIC", { type: "image/heic" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("IMG_1.HEIC");
    expect(alert).toHaveTextContent("HEIC");
    expect(uploads).toBe(0);
  });

  it("shows the server's reason when it refuses an upload", async () => {
    serveLibrary();
    server.use(
      http.post(api("/admin/media"), () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION",
              message: "Invalid input",
              fields: { file: "Not a readable JPEG, PNG or WebP image" },
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderWithStore(<Harness />);
    await user.click(screen.getByRole("button", { name: "Choose image" }));
    await findTile("White cap");

    await user.upload(screen.getByLabelText("Image files"), new File(["x"], "broken.jpg", { type: "image/jpeg" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("broken.jpg");
    expect(alert).toHaveTextContent("Not a readable JPEG, PNG or WebP image");
  });

  it("cannot be confirmed while an upload is still on its way", async () => {
    serveLibrary();
    let release: (() => void) | undefined;
    server.use(
      http.post(api("/admin/media"), async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return HttpResponse.json(image("m9", ""), { status: 201 });
      }),
    );
    const { user } = renderWithStore(<Harness />);
    await user.click(screen.getByRole("button", { name: "Choose image" }));
    await findTile("White cap");

    await user.upload(screen.getByLabelText("Image files"), new File(["x"], "new.jpg", { type: "image/jpeg" }));
    expect(screen.getByRole("button", { name: "Use selected" })).toBeDisabled();

    await waitFor(() => expect(release).toBeDefined());
    release!();
    await waitFor(() => expect(screen.getByRole("button", { name: "Use selected" })).toBeEnabled());
  });

  it("keeps an upload's progress and choices when closed and opened again", async () => {
    const uploads = heldUploads(serveLibrary());
    const { user, container } = renderWithStore(<Harness multiple />);
    await user.click(screen.getByRole("button", { name: "Choose images" }));
    await findTile("White cap");
    await user.upload(screen.getByLabelText("Image files"), [jpeg("one.jpg"), jpeg("two.jpg")]);
    await uploads.answer();
    await screen.findByRole("button", { name: "Uploading 2 of 2" });

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Choose images" }));

    // The same batch is still running: no second one can start, and it cannot be confirmed yet.
    expect(screen.getByRole("button", { name: "Uploading 2 of 2" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Use selected" })).toBeDisabled();
    expect(await findTile("Upload 1")).toHaveAttribute("aria-pressed", "true");

    await uploads.answer();
    await waitFor(() => expect(tile("Upload 2")).toHaveAttribute("aria-pressed", "true"));
    await user.click(screen.getByRole("button", { name: "Use selected" }));
    expect(output(container)).toBe("new1,new2");
    expect(uploads.sent()).toBe(2);
  });

  it("reports every failure of a mixed batch, even those that happened while closed", async () => {
    const uploads = heldUploads(serveLibrary());
    const { user, container } = renderWithStore(<Harness multiple />, { applyAccept: false });
    await user.click(screen.getByRole("button", { name: "Choose images" }));
    await findTile("White cap");
    await user.upload(screen.getByLabelText("Image files"), [
      jpeg("good.jpg"),
      jpeg("broken.jpg"),
      new File(["x"], "IMG_2.HEIC", { type: "image/heic" }),
      jpeg("also-good.jpg"),
    ]);
    await uploads.answer();
    await screen.findByRole("button", { name: "Uploading 2 of 4" });
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await uploads.answer("Not a readable JPEG, PNG or WebP image");
    await uploads.answer();
    await user.click(screen.getByRole("button", { name: "Choose images" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Use selected" })).toBeEnabled());

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("2 files were not uploaded");
    expect(alert).toHaveTextContent("broken.jpg: Not a readable JPEG, PNG or WebP image");
    expect(alert).toHaveTextContent("IMG_2.HEIC: iPhone HEIC photos cannot be used.");
    // Both good files are in the library; Cancel changed nothing outside.
    expect(await findTile("Upload 1")).toBeInTheDocument();
    expect(tile("Upload 3")).toBeInTheDocument();
    expect(output(container)).toBe("");
  });

  it("chooses what was just uploaded", async () => {
    const items = serveLibrary();
    let type = "";
    server.use(
      http.post(api("/admin/media"), ({ request }) => {
        type = request.headers.get("content-type") ?? "";
        const added = image("m9", "");
        items.unshift(added);
        return HttpResponse.json(added, { status: 201 });
      }),
    );
    const { user, container } = renderWithStore(<Harness />);
    await user.click(screen.getByRole("button", { name: "Choose image" }));
    await findTile("White cap");

    await user.upload(screen.getByLabelText("Image files"), new File(["x"], "new.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(tile("Image with no description")).toHaveAttribute("aria-pressed", "true"));
    await user.click(screen.getByRole("button", { name: "Use selected" }));

    expect(output(container)).toBe("m9");
    expect(type).toMatch(/^multipart\/form-data/);
  });
});
