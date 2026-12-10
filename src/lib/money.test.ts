import { describe, expect, it } from "vitest";
import { MAX_PAISE, discountedPaise, formatRupees, paiseToRupees, rupeesToPaise } from "./money";

describe("rupeesToPaise", () => {
  it("turns rupees into whole paise exactly", () => {
    expect(rupeesToPaise("90")).toBe(9000);
    expect(rupeesToPaise("90.50")).toBe(9050);
    expect(rupeesToPaise("90.5")).toBe(9050);
    expect(rupeesToPaise("0.29")).toBe(29);
    expect(rupeesToPaise("1.15")).toBe(115);
    expect(rupeesToPaise("4.35")).toBe(435);
    expect(rupeesToPaise("1005.07")).toBe(100507);
    expect(rupeesToPaise("0")).toBe(0);
    expect(rupeesToPaise(".5")).toBe(50);
    expect(rupeesToPaise("90.")).toBe(9000);
  });

  it("accepts the ways a price is written in India", () => {
    expect(rupeesToPaise(" 1,250.50 ")).toBe(125050);
    expect(rupeesToPaise("1,25,000")).toBe(12500000);
    expect(rupeesToPaise("₹ 450")).toBe(45000);
  });

  it("accepts commas only as Western or Indian thousands grouping", () => {
    expect(rupeesToPaise("1,250,000")).toBe(125000000);
    expect(rupeesToPaise("12,50,000.50")).toBe(125000050);
    expect(rupeesToPaise("1,250")).toBe(125000);
    for (const text of ["90,50", "1,2,3", ",100", "100,", "1,,000", "12,5000", "1,25,0000", "1,2500", "12,500,00"]) {
      expect(() => rupeesToPaise(text), text).toThrow("Use rupees with up to two decimals, like 1250 or 1250.50");
    }
  });

  it("means no price when blank", () => {
    expect(rupeesToPaise("")).toBeNull();
    expect(rupeesToPaise("   ")).toBeNull();
  });

  it("refuses what is not an exact amount of rupees", () => {
    expect(() => rupeesToPaise("90.505")).toThrow();
    expect(() => rupeesToPaise("-1")).toThrow();
    expect(() => rupeesToPaise("abc")).toThrow();
    expect(() => rupeesToPaise("1e3")).toThrow();
    expect(() => rupeesToPaise("12.3.4")).toThrow();
    expect(() => rupeesToPaise(",")).toThrow();
    expect(() => rupeesToPaise(".")).toThrow();
  });

  it("refuses amounts the database cannot hold", () => {
    expect(rupeesToPaise("21474836.47")).toBe(MAX_PAISE);
    expect(() => rupeesToPaise("21474836.48")).toThrow(/at most/);
    expect(() => rupeesToPaise("99999999999999999999")).toThrow(/at most/);
  });

  it("explains the format in its message", () => {
    expect(() => rupeesToPaise("90.505")).toThrow("Use rupees with up to two decimals, like 1250 or 1250.50");
  });
});

describe("paiseToRupees", () => {
  it("writes paise back as rupees for a field", () => {
    expect(paiseToRupees(9000)).toBe("90");
    expect(paiseToRupees(9050)).toBe("90.50");
    expect(paiseToRupees(9005)).toBe("90.05");
    expect(paiseToRupees(5)).toBe("0.05");
    expect(paiseToRupees(0)).toBe("0");
    expect(paiseToRupees(null)).toBe("");
  });

  it("round-trips with rupeesToPaise", () => {
    for (const paise of [0, 1, 29, 115, 9050, 125050, MAX_PAISE]) {
      expect(rupeesToPaise(paiseToRupees(paise))).toBe(paise);
    }
  });
});

describe("formatRupees", () => {
  it("shows Indian grouping with paise", () => {
    expect(formatRupees(125000)).toBe("₹1,250.00");
    expect(formatRupees(1250000050)).toBe("₹1,25,00,000.50");
  });
});

describe("discountedPaise", () => {
  it("takes a whole percentage off, to the nearest paisa", () => {
    expect(discountedPaise(10000, 10)).toBe(9000);
    expect(discountedPaise(999, 15)).toBe(849); // 849.15
    expect(discountedPaise(150, 1)).toBe(149); // 148.5 rounds up to 149
  });
});
