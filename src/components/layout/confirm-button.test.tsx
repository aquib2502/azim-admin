import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmButton } from "./confirm-button";

describe("ConfirmButton", () => {
  it("asks first, then runs the action once", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <ConfirmButton title="Delete this colour?" description="Products lose this colour." onConfirm={onConfirm}>
        Delete
      </ConfirmButton>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete this colour?" });
    expect(dialog).toHaveTextContent("Products lose this colour.");
    expect(onConfirm).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("keeps the dialog open and explains a refusal", async () => {
    const onConfirm = vi.fn().mockRejectedValue({
      status: 409,
      data: { error: { code: "IN_USE", message: "This image is used by 2 products" } },
    });
    render(
      <ConfirmButton title="Delete image?" description="It cannot be brought back." onConfirm={onConfirm}>
        Delete
      </ConfirmButton>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This image is used by 2 products");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
