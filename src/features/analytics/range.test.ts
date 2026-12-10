import { describe, expect, it } from "vitest";
import { dayLabel, kolkataToday, PRESETS, presetRange } from "./range";

describe("date presets", () => {
  it("offers 7, 30 and 90 days", () => {
    expect(PRESETS).toEqual([7, 30, 90]);
  });

  it("takes today in India, not in UTC or on the device", () => {
    // 18:29 UTC is 23:59 in Kolkata; a minute later it is the next day.
    expect(kolkataToday(new Date("2026-12-09T18:29:59Z"))).toBe("2026-12-09");
    expect(kolkataToday(new Date("2026-12-09T18:30:00Z"))).toBe("2026-12-10");
  });

  it("counts both ends of the range", () => {
    expect(presetRange(7, "2026-12-10")).toEqual({ from: "2026-12-04", to: "2026-12-10" });
    expect(presetRange(30, "2026-12-10")).toEqual({ from: "2026-11-11", to: "2026-12-10" });
    expect(presetRange(90, "2026-12-10")).toEqual({ from: "2026-09-12", to: "2026-12-10" });
  });

  it("crosses a year and a leap day", () => {
    expect(presetRange(7, "2027-01-03").from).toBe("2026-12-28");
    expect(presetRange(7, "2028-03-03").from).toBe("2028-02-26");
  });

  it("names a day shortly", () => {
    expect(dayLabel("2026-12-04")).toBe("4 Dec");
  });
});
