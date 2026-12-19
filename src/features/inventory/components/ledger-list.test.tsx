import { screen, waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/dom";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { movement } from "../test-rows";
import { LedgerList } from "./ledger-list";

function backend() {
  const queries: string[] = [];
  server.use(
    http.get(api("/admin/ledger"), ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json({ items: [movement], page: 1, pageSize: 20, total: 45 });
    }),
  );
  return queries;
}

const csv = () => screen.getByRole("link", { name: "Download for Excel" });

describe("LedgerList", () => {
  it("shows each change in India time with its sign and balance", async () => {
    backend();
    renderWithStore(<LedgerList />);
    const link = await screen.findByRole("link", { name: "Thobe" });
    const text = link.closest("tr")!.textContent!;
    for (const part of ["M / White", "10 Dec 2026", "Sold or taken out", "−7", "3", "Counter sale", "owner@example.com"]) {
      expect(text).toContain(part);
    }
    expect(link).toHaveAttribute("href", "/ledger?variantId=v1");
  });

  it("filters the table, and the CSV link carries the filters without paging", async () => {
    const queries = backend();
    const { user } = renderWithStore(<LedgerList />);
    await screen.findByRole("link", { name: "Thobe" });
    expect(csv()).toHaveAttribute("href", "/api/v1/admin/ledger.csv");

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(queries.at(-1)).toContain("page=2"));
    await user.selectOptions(screen.getByLabelText("Why"), "Damaged");
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });

    await waitFor(() => expect(queries.at(-1)).toContain("from=2026-12-01"));
    expect(queries.at(-1)).toContain("page=1");
    expect(queries.at(-1)).toContain("reason=damaged");
    expect(csv()).toHaveAttribute("href", "/api/v1/admin/ledger.csv?reason=damaged&from=2026-12-01");
  });

  it("asks for nothing and offers no CSV while the dates are wrong", async () => {
    const queries = backend();
    renderWithStore(<LedgerList />);
    await screen.findByRole("link", { name: "Thobe" });
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-10" } });
    await waitFor(() => expect(queries.at(-1)).toContain("from=2026-12-10"));
    const asked = queries.length;

    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-01" } });

    expect(screen.getByText("This is before the From date.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Download for Excel" })).not.toBeInTheDocument();
    expect(queries).toHaveLength(asked);
  });

  it("can show one variant's history", async () => {
    const queries = backend();
    renderWithStore(<LedgerList variantId="v1" />);
    await screen.findByRole("link", { name: "Thobe" });

    expect(queries.at(-1)).toContain("variantId=v1");
    expect(csv()).toHaveAttribute("href", "/api/v1/admin/ledger.csv?variantId=v1");
    expect(screen.getByText(/Showing only/)).toHaveTextContent("Showing only Thobe, M / White");
    expect(screen.getByRole("link", { name: "Show all changes" })).toHaveAttribute("href", "/ledger");
  });
});
