import { describe, expect, it } from "vitest";
import { dateErrors, formatKolkata, ledgerCsvHref, ledgerParams, NO_LEDGER_FILTERS, signed } from "./ledger-values";

describe("ledger filters", () => {
  it("sends only the filters that are set", () => {
    expect(ledgerParams(NO_LEDGER_FILTERS)).toEqual({});
    expect(ledgerParams({ ...NO_LEDGER_FILTERS, reason: "damaged", from: "2026-12-01", variantId: "v1" })).toEqual({
      reason: "damaged", from: "2026-12-01", variantId: "v1",
    });
  });

  it("builds the CSV link from the filters, without paging", () => {
    expect(ledgerCsvHref(NO_LEDGER_FILTERS)).toBe("/api/v1/admin/ledger.csv");
    expect(ledgerCsvHref({ ...NO_LEDGER_FILTERS, productId: "p1", to: "2026-12-10" })).toBe(
      "/api/v1/admin/ledger.csv?productId=p1&to=2026-12-10",
    );
  });

  it("refuses a half typed year and a range that ends before it starts", () => {
    expect(dateErrors("", "")).toEqual({});
    expect(dateErrors("2026-12-01", "2026-12-01")).toEqual({});
    expect(dateErrors("0202-12-01", "")).toEqual({ from: "Enter the full date." });
    expect(dateErrors("2026-12-10", "2026-12-01")).toEqual({ to: "This is before the From date." });
  });
});

describe("formatting", () => {
  it("shows times in India", () => {
    // 20:00 UTC is 01:30 the next day in India.
    expect(formatKolkata("2026-12-09T20:00:00.000Z")).toMatch(/^10 Dec 2026, 1:30\sam$/i);
  });

  it("signs a change", () => {
    expect(signed(10)).toBe("+10");
    expect(signed(-7)).toBe("−7");
    expect(signed(-1200)).toBe("−1,200");
  });
});
