import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { attar, movement, thobe } from "@/features/inventory/test-rows";
import type { Dashboard as Figures } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { Dashboard } from "./dashboard";

const figures: Figures = {
  activeProducts: 12,
  activeVariants: 40,
  trackedCount: 30,
  byCategory: [{ categoryName: "Clothing", items: 40, pieces: 1250 }],
  unitsInStock: 1250,
  stockValuePaise: 123456750,
  unpricedUnits: 6,
  low: [attar],
  soldOut: [{ ...thobe, stockOnHand: 0, state: "sold_out" }],
  lowCount: 14,
  soldOutCount: 1,
  recent: [movement],
};

const empty: Figures = {
  ...figures,
  trackedCount: 0,
  unitsInStock: 0,
  stockValuePaise: 0,
  unpricedUnits: 0,
  low: [],
  soldOut: [],
  lowCount: 0,
  soldOutCount: 0,
  recent: [],
};

const month = {
  daily: [{ date: "2026-12-10", added: 10, removed: 7 }],
  byReason: [],
  byCategory: [],
  mostMoved: [{ variantId: "v1", label: "Thobe - M / White", units: 17 }],
  notMoved: [],
};

beforeEach(() => server.use(http.get(api("/admin/analytics"), () => HttpResponse.json(month))));

function show(data: Figures) {
  server.use(http.get(api("/admin/dashboard"), () => HttpResponse.json(data)));
  return renderWithStore(<Dashboard />);
}

describe("Dashboard", () => {
  it("shows the stock value in rupees and states how many units are unpriced", async () => {
    show(figures);
    expect(await screen.findByText("₹12,34,567.50")).toBeInTheDocument();
    expect(screen.getByText("6 pieces have no price")).toBeInTheDocument();
  });

  it("splits every item on sale by how its stock stands, each opening those items", async () => {
    show(figures);
    const health = await screen.findByRole("region", { name: "How is my stock?" });
    expect(health).toHaveTextContent("40items");
    expect(within(health).getByRole("link", { name: /Enough in stock\s*15/ })).toHaveAttribute(
      "href",
      "/inventory?state=in_stock&active=true",
    );
    expect(within(health).getByRole("link", { name: /Running low\s*14/ })).toBeInTheDocument();
    expect(within(health).getByRole("link", { name: /Sold out\s*1$/ })).toBeInTheDocument();
    expect(within(health).getByRole("link", { name: /Not counted yet\s*10/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Pieces in stock by category" })).toHaveTextContent("Clothing1,250");
  });

  it("charts the last 30 days and the items moving fastest", async () => {
    show(figures);
    const flow = await screen.findByRole("region", { name: "Stock in and out, last 30 days" });
    expect(flow).toHaveTextContent("10 came in, 7 went out");
    expect(screen.getByRole("region", { name: "Moving fastest, last 30 days" })).toHaveTextContent("Thobe - M / White17");
  });

  it("says that orders and visitors are not recorded", async () => {
    show(figures);
    expect(await screen.findByText(/does not record orders or money/)).toBeInTheDocument();
  });

  it("does not show ₹0 as the value when no unit has a price", async () => {
    show({ ...figures, stockValuePaise: 0, unpricedUnits: 1250 });
    expect(await screen.findByText("No prices yet")).toBeInTheDocument();
    expect(screen.getByText("1,250 pieces have no price")).toBeInTheDocument();
    expect(screen.queryByText("₹0.00")).not.toBeInTheDocument();
  });

  it("links the low and sold-out lists to the inventory, filtered", async () => {
    show(figures);
    const low = await screen.findByRole("region", { name: "Running low: order more" });
    expect(low).toHaveTextContent("Showing 1 of 14.");
    expect(within(low).getByRole("link", { name: "See all running low" })).toHaveAttribute(
      "href",
      "/inventory?state=low&active=true",
    );
    expect(within(low).getByRole("link", { name: "Attar" })).toHaveAttribute("href", "/inventory?q=AZ-BBBBBB");
    const out = screen.getByRole("region", { name: "Sold out" });
    expect(out).not.toHaveTextContent("Showing");
    expect(within(out).getByRole("link", { name: "See all sold out" })).toHaveAttribute(
      "href",
      "/inventory?state=sold_out&active=true",
    );
  });

  it("lists recent changes with their direction and time in India", async () => {
    show(figures);
    const recent = await screen.findByRole("region", { name: "Latest stock changes" });
    expect(recent).toHaveTextContent("Thobe, M / White");
    expect(recent).toHaveTextContent("−7");
    expect(recent).toHaveTextContent("10 Dec 2026, 1:30 am");
  });

  it("guides the owner to start counting instead of showing zeros", async () => {
    show(empty);
    expect(await screen.findByRole("heading", { name: "You are not counting any stock yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose items to count" })).toHaveAttribute(
      "href",
      "/inventory?state=untracked",
    );
    expect(screen.getByRole("region", { name: "How is my stock?" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Running low: order more" })).not.toBeInTheDocument();
  });

  it("counts a tracked item that is sold out as tracking started", async () => {
    show({ ...empty, soldOutCount: 1, soldOut: [{ ...thobe, stockOnHand: 0, state: "sold_out" }] });
    expect(await screen.findByRole("region", { name: "Sold out" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You are not counting any stock yet" })).not.toBeInTheDocument();
  });

  it("asks for a first product when the shop has none", async () => {
    show({ ...empty, activeProducts: 0, activeVariants: 0 });
    expect(await screen.findByRole("link", { name: "Add your first product" })).toHaveAttribute("href", "/products/new");
  });

  it("offers to try again when it cannot be read, and writes nothing", async () => {
    const writes = vi.fn();
    server.use(
      http.all(api("/admin/*"), ({ request }) => void (request.method !== "GET" && writes())),
      http.get(api("/admin/dashboard"), () => HttpResponse.error()),
    );
    const { user } = renderWithStore(<Dashboard />);
    const again = await screen.findByRole("button", { name: "Try again" });
    server.use(http.get(api("/admin/dashboard"), () => HttpResponse.json(figures)));
    await user.click(again);
    expect(await screen.findByText("₹12,34,567.50")).toBeInTheDocument();
    expect(writes).not.toHaveBeenCalled();
  });
});
