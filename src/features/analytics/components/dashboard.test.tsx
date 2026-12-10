import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { attar, movement, thobe } from "@/features/inventory/test-rows";
import type { Dashboard as Figures } from "@/lib/types";
import { renderWithStore } from "@/test/render";
import { api, server } from "@/test/server";
import { Dashboard } from "./dashboard";

const figures: Figures = {
  activeProducts: 12,
  activeVariants: 40,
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
  unitsInStock: 0,
  stockValuePaise: 0,
  unpricedUnits: 0,
  low: [],
  soldOut: [],
  lowCount: 0,
  soldOutCount: 0,
  recent: [],
};

function show(data: Figures) {
  server.use(http.get(api("/admin/dashboard"), () => HttpResponse.json(data)));
  return renderWithStore(<Dashboard />);
}

describe("Dashboard", () => {
  it("shows the stock value in rupees and states how many units are unpriced", async () => {
    show(figures);
    expect(await screen.findByText("₹12,34,567.50")).toBeInTheDocument();
    expect(screen.getByText("6 units have no price and are not in this value.")).toBeInTheDocument();
  });

  it("says which figures are for tracked items only", async () => {
    show(figures);
    const counted = await screen.findByRole("region", { name: "Stock of tracked items" });
    expect(counted).toHaveTextContent("1,250");
    const shop = screen.getByRole("region", { name: "On sale, tracked or not" });
    expect(shop).toHaveTextContent("12 products");
    expect(shop).toHaveTextContent("40 variants");
  });

  it("does not show ₹0 as the value when no unit has a price", async () => {
    show({ ...figures, stockValuePaise: 0, unpricedUnits: 1250 });
    expect(await screen.findByText("No prices yet")).toBeInTheDocument();
    expect(screen.getByText("1,250 units have no price and are not in this value.")).toBeInTheDocument();
    expect(screen.queryByText("₹0.00")).not.toBeInTheDocument();
  });

  it("links the low and sold-out lists to the inventory, filtered", async () => {
    show(figures);
    const low = await screen.findByRole("region", { name: "Low stock" });
    expect(low).toHaveTextContent("Showing 1 of 14.");
    expect(within(low).getByRole("link", { name: "See low stock in inventory" })).toHaveAttribute(
      "href",
      "/inventory?state=low&active=true",
    );
    expect(within(low).getByRole("link", { name: "Attar" })).toHaveAttribute("href", "/inventory?q=AZ-BBBBBB");
    const out = screen.getByRole("region", { name: "Sold out" });
    expect(out).not.toHaveTextContent("Showing");
    expect(within(out).getByRole("link", { name: "See sold-out items in inventory" })).toHaveAttribute(
      "href",
      "/inventory?state=sold_out&active=true",
    );
  });

  it("lists recent changes with their direction and time in India", async () => {
    show(figures);
    const recent = await screen.findByRole("region", { name: "Recent changes" });
    expect(recent).toHaveTextContent("Thobe, M / White");
    expect(recent).toHaveTextContent("−7");
    expect(recent).toHaveTextContent("10 Dec 2026, 1:30 am");
  });

  it("guides the owner to start tracking instead of showing zeros", async () => {
    show(empty);
    expect(await screen.findByRole("heading", { name: "Nothing on sale is being tracked yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose items to track" })).toHaveAttribute(
      "href",
      "/inventory?state=untracked",
    );
    expect(screen.queryByRole("region", { name: "Stock of tracked items" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Low stock" })).not.toBeInTheDocument();
  });

  it("counts a tracked item that is sold out as tracking started", async () => {
    show({ ...empty, soldOutCount: 1, soldOut: [{ ...thobe, stockOnHand: 0, state: "sold_out" }] });
    expect(await screen.findByRole("region", { name: "Sold out" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nothing on sale is being tracked yet" })).not.toBeInTheDocument();
  });

  it("asks for a first product when the shop has none", async () => {
    show({ ...empty, activeProducts: 0, activeVariants: 0 });
    expect(await screen.findByRole("link", { name: "Add a product" })).toHaveAttribute("href", "/products/new");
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
