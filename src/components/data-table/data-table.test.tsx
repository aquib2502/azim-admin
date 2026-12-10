import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmButton } from "@/components/layout/confirm-button";
import { DataTable, type Column } from "./data-table";

type Row = { id: string; title: string; stock: number };
const columns: Column<Row>[] = [
  { key: "title", header: "Product", cell: (row) => row.title },
  { key: "stock", header: "Stock", align: "right", cell: (row) => row.stock },
];
const base = {
  columns,
  getRowId: (row: Row) => row.id,
  page: 1,
  onPageChange: () => {},
  onRetry: () => {},
  emptyMessage: "No products yet",
};

describe("DataTable", () => {
  it("shows placeholder rows while loading", () => {
    render(<DataTable {...base} data={undefined} total={0} isLoading error={undefined} />);

    const table = screen.getByRole("table");
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByTestId("data-table-skeleton-row").length).toBeGreaterThan(0);
    expect(screen.queryByText("No products yet")).not.toBeInTheDocument();
  });

  it("shows the empty message when there are no rows", () => {
    render(<DataTable {...base} data={[]} total={0} isLoading={false} error={undefined} />);

    expect(screen.getByText("No products yet")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Pagination" })).not.toBeInTheDocument();
  });

  it("shows the error with a retry button", async () => {
    const onRetry = vi.fn();
    const error = { status: "FETCH_ERROR", error: "TypeError: Failed to fetch" };
    render(<DataTable {...base} data={undefined} total={0} isLoading={false} error={error} onRetry={onRetry} />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Cannot reach the server. Check the connection and try again.");
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("shows rows and moves between pages", async () => {
    const onPageChange = vi.fn();
    const data = [
      { id: "a", title: "White thobe", stock: 4 },
      { id: "b", title: "Miswak", stock: 12 },
    ];
    render(
      <DataTable
        {...base}
        data={data}
        total={45}
        page={2}
        pageSize={20}
        onPageChange={onPageChange}
        isLoading={false}
        error={undefined}
      />,
    );

    expect(screen.getByRole("columnheader", { name: "Product" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "White thobe" })).toBeInTheDocument();
    expect(screen.getByText("21–40 of 45")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    await userEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
  });

  it("disables the buttons at either end", () => {
    render(<DataTable {...base} data={[{ id: "a", title: "Cap", stock: 1 }]} total={21} isLoading={false} error={undefined} />);

    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
  });

  it("goes back to the last page when the only row on a later page is deleted", () => {
    const onPageChange = vi.fn();
    render(
      <DataTable {...base} data={[]} total={20} page={2} onPageChange={onPageChange} isLoading={false} error={undefined} />,
    );

    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(screen.queryByText("No products yet")).not.toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Pagination" });
    expect(within(nav).getByRole("button", { name: "Previous page" })).toBeEnabled();
  });

  it("offers the way back from an empty later page even when nothing is left", () => {
    const onPageChange = vi.fn();
    render(
      <DataTable {...base} data={[]} total={0} page={3} onPageChange={onPageChange} isLoading={false} error={undefined} />,
    );

    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
  });

  it("does not change page while the empty page is still loading", () => {
    const onPageChange = vi.fn();
    render(<DataTable {...base} data={[]} total={20} page={2} onPageChange={onPageChange} isLoading={false} isFetching error={undefined} />);

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("opens a row only from the row itself, not from the controls inside it", async () => {
    const onRowClick = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const withControls: Column<Row>[] = [
      ...columns,
      {
        key: "actions",
        header: "Actions",
        cell: (row) => (
          <>
            <button type="button" onClick={onEdit}>
              Edit <span>{row.title}</span>
            </button>
            <a href="#stock">Stock</a>
            <label>
              Shown <input type="checkbox" />
            </label>
            <button type="button" role="switch" aria-checked="false">
              Live
            </button>
            <ConfirmButton title={`Delete ${row.title}?`} description="This cannot be undone." onConfirm={onDelete}>
              Delete
            </ConfirmButton>
          </>
        ),
      },
    ];
    render(
      <DataTable
        {...base}
        columns={withControls}
        data={[{ id: "a", title: "Cap", stock: 1 }]}
        total={1}
        isLoading={false}
        error={undefined}
        onRowClick={onRowClick}
      />,
    );

    await userEvent.click(screen.getByText("Cap", { selector: "span" }));
    await userEvent.click(screen.getByRole("link", { name: "Stock" }));
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByText("Shown"));
    await userEvent.click(screen.getByRole("switch", { name: "Live" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await userEvent.click(within(dialog).getByText("This cannot be undone."));
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onRowClick).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("cell", { name: "Cap" }));
    expect(onRowClick).toHaveBeenCalledOnce();
    expect(onRowClick).toHaveBeenCalledWith({ id: "a", title: "Cap", stock: 1 });
  });
});
