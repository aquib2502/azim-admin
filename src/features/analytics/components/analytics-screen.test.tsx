import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Analytics } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { AnalyticsScreen } from "./analytics-screen";

const data: Analytics = {
  daily: [
    { date: "2026-12-09", added: 10, removed: 0 },
    { date: "2026-12-10", added: 0, removed: 7 },
  ],
  byReason: [
    { reason: "received", units: 10 },
    { reason: "removed", units: 7 },
  ],
  byCategory: [{ categoryName: "Clothing", added: 10, removed: 7 }],
  mostMoved: [{ variantId: "v1", label: "Thobe - M / White", units: 17 }],
  notMoved: [{ variantId: "v2", label: "Attar", stockOnHand: 4 }],
};

const nothing: Analytics = {
  daily: [
    { date: "2026-11-11", added: 0, removed: 0 },
    { date: "2026-12-10", added: 0, removed: 0 },
  ],
  byReason: [],
  byCategory: [],
  mostMoved: [],
  notMoved: [],
};

function backend(answer: Analytics = data) {
  const queries: string[] = [];
  server.use(
    http.get(api("/admin/analytics"), ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json(answer);
    }),
  );
  return queries;
}

describe("AnalyticsScreen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T20:00:00Z")); // 10 December in India
  });
  afterEach(() => vi.useRealTimers());

  it("asks for the last 30 days in India time, and the chosen preset after", async () => {
    const queries = backend();
    const { user } = renderWithStore(<AnalyticsScreen />);
    await waitFor(() => expect(queries.at(-1)).toBe("?from=2026-11-11&to=2026-12-10"));
    expect(screen.getByRole("button", { name: "Last 30 days" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Last 7 days" }));
    await waitFor(() => expect(queries.at(-1)).toBe("?from=2026-12-04&to=2026-12-10"));
    await user.click(screen.getByRole("button", { name: "Last 90 days" }));
    await waitFor(() => expect(queries.at(-1)).toBe("?from=2026-09-12&to=2026-12-10"));
  });

  it("gives the chart's figures as words and as a table", async () => {
    backend();
    renderWithStore(<AnalyticsScreen />);
    const flow = await screen.findByRole("region", { name: "Stock in and out, day by day" });
    expect(flow).toHaveTextContent("10 pieces came in and 7 went out");
    const table = within(flow).getByRole("table", { hidden: true });
    expect(within(table).getByRole("row", { name: /9 Dec 10 0/, hidden: true })).toBeInTheDocument();
  });

  it("labels reasons, categories and items directly", async () => {
    backend();
    renderWithStore(<AnalyticsScreen />);
    const reasons = await screen.findByRole("region", { name: "Why did stock change?" });
    expect(reasons).toHaveTextContent("New stock arrived10");
    const categories = screen.getByRole("region", { name: "Which categories moved?" });
    expect(categories).toHaveTextContent("Clothing");
    expect(categories).toHaveTextContent("Came in10");
    expect(categories).toHaveTextContent("Went out7");
    expect(screen.getByRole("link", { name: "Thobe - M / White" })).toHaveAttribute("href", "/ledger?variantId=v1");
    expect(screen.getByRole("region", { name: "Sitting on the shelf" })).toHaveTextContent("4 in stock");
  });

  it("says there is nothing rather than drawing an empty chart", async () => {
    backend(nothing);
    renderWithStore(<AnalyticsScreen />);
    expect(await screen.findByText(/Nothing came in or went out from 11 Nov to 10 Dec/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Why did stock change?" })).not.toBeInTheDocument();
  });

  it("offers to try again when it cannot be read", async () => {
    server.use(http.get(api("/admin/analytics"), () => HttpResponse.error()));
    renderWithStore(<AnalyticsScreen />);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
