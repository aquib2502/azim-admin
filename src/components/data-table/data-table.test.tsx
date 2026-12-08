import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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
});
