import { describe, expect, it } from "vitest";
import { buckets, totals } from "./flow";

const days = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.UTC(2026, 8, 12 + index)).toISOString().slice(0, 10),
    added: 2,
    removed: 1,
  }));

describe("buckets", () => {
  it("keeps one bar a day up to 30 days", () => {
    const result = buckets(days(30));
    expect(result.unit).toBe("day");
    expect(result.rows).toHaveLength(30);
    expect(result.rows[0]).toEqual({ from: "2026-09-12", to: "2026-09-12", label: "12 Sept", added: 2, removed: 1 });
  });

  it("groups a longer range into weeks ending on its last day, losing nothing", () => {
    const result = buckets(days(90));
    expect(result.unit).toBe("week");
    expect(result.rows).toHaveLength(13);
    // The oldest week is the short one: 90 = 6 + 12 weeks of 7.
    expect(result.rows[0]).toMatchObject({ from: "2026-09-12", to: "2026-09-17", added: 12, removed: 6 });
    expect(result.rows.at(-1)).toMatchObject({ from: "2026-12-04", to: "2026-12-10", added: 14, removed: 7 });
    expect(totals(result.rows)).toEqual(totals(days(90)));
  });

  it("adds up both directions", () => {
    expect(totals(days(7))).toEqual({ added: 14, removed: 7 });
  });
});
