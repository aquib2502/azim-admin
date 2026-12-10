import { describe, expect, it, vi } from "vitest";
import { newRequestId, outcomeOf, parseQuantity, previewStock, REASONS, rowName, stockInput } from "./stock-values";

const api = (status: number, code: string, message = "x") => ({ status, data: { error: { code, message } } });

describe("reasons", () => {
  it("follows the mode, most likely first", () => {
    expect(REASONS.add).toEqual(["received", "opening", "correction"]);
    expect(REASONS.remove).toEqual(["removed", "damaged", "correction"]);
    expect(REASONS.set).toEqual(["correction", "opening"]);
  });
});

describe("parseQuantity", () => {
  it("takes whole numbers within the mode's limits", () => {
    expect(parseQuantity("add", " 10 ")).toEqual({ quantity: 10 });
    expect(parseQuantity("set", "0")).toEqual({ quantity: 0 });
    expect(parseQuantity("remove", "100000")).toEqual({ quantity: 100000 });
  });

  it.each(["", "  ", "1.5", "-1", "+2", "1e3", "1,000", "abc", "100001"])("refuses %j", (text) => {
    for (const mode of ["add", "remove", "set"] as const) {
      expect(parseQuantity(mode, text)).toHaveProperty("error");
    }
  });

  it("refuses 0 for add and remove", () => {
    expect(parseQuantity("add", "0")).toEqual({ error: "Enter 1 or more." });
    expect(parseQuantity("remove", "0")).toEqual({ error: "Enter 1 or more." });
  });
});

describe("previewStock", () => {
  it("gives the stock after the change", () => {
    expect(previewStock("add", 5, "3")).toEqual({ next: 8 });
    expect(previewStock("remove", 5, "3")).toEqual({ next: 2 });
    expect(previewStock("set", 5, "3")).toEqual({ next: 3 });
  });

  it("blocks removing more than there is", () => {
    expect(previewStock("remove", 5, "6")).toEqual({ next: null, error: "Only 5 in stock, so 6 cannot be removed." });
    expect(previewStock("remove", 5, "5")).toEqual({ next: 0 });
  });

  it("blocks setting the figure already there", () => {
    expect(previewStock("set", 5, "5")).toEqual({ next: null, error: "The stock is already 5." });
  });

  it("shows nothing until the quantity is usable", () => {
    expect(previewStock("add", 5, "")).toEqual({ next: null });
    expect(previewStock("add", 5, "2.5")).toEqual({ next: null });
  });
});

describe("stockInput", () => {
  it("leaves an empty note out and trims the rest", () => {
    expect(stockInput("add", 2, "received", "   ", "id-1")).toEqual({
      mode: "add", quantity: 2, reason: "received", requestId: "id-1",
    });
    expect(stockInput("set", 0, "correction", " count ", "id-1")).toHaveProperty("note", "count");
  });
});

describe("outcomeOf", () => {
  it("knows when the server may have saved the change", () => {
    expect(outcomeOf({ status: "FETCH_ERROR", error: "x" })).toBe("unknown");
    expect(outcomeOf({ status: "TIMEOUT_ERROR", error: "x" })).toBe("unknown");
    expect(outcomeOf({ status: "PARSING_ERROR", originalStatus: 502, data: "<html>" })).toBe("unknown");
    expect(outcomeOf(api(500, "INTERNAL"))).toBe("unknown");
    expect(outcomeOf(new Error("boom"))).toBe("unknown");
  });

  it("knows a refusal that wrote nothing", () => {
    for (const [status, code] of [[400, "VALIDATION"], [401, "UNAUTHENTICATED"], [403, "CSRF"], [409, "INSUFFICIENT_STOCK"], [429, "RATE_LIMITED"]] as const) {
      expect(outcomeOf(api(status, code))).toBe("refused");
    }
    expect(outcomeOf({ status: "CUSTOM_ERROR", error: "ACCOUNT_CHANGED" })).toBe("refused");
  });
});

describe("newRequestId", () => {
  const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  it("is a version 4 uuid", () => {
    expect(newRequestId()).toMatch(V4);
    expect(newRequestId()).not.toBe(newRequestId());
  });

  // A phone reaching the shop's computer over plain http has no crypto.randomUUID.
  it("works without crypto.randomUUID", () => {
    vi.stubGlobal("crypto", { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    expect(newRequestId()).toMatch(V4);
    vi.unstubAllGlobals();
  });
});

describe("rowName", () => {
  it("drops the empty label of a product without sizes or colours", () => {
    expect(rowName({ productTitle: "Attar", variantLabel: "" })).toBe("Attar");
    expect(rowName({ productTitle: "Thobe", variantLabel: "M / White" })).toBe("Thobe, M / White");
  });
});
