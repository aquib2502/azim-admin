import type { Analytics } from "@/lib/types";
import { dayLabel } from "./range";

export type FlowRow = { from: string; to: string; label: string; added: number; removed: number };

/** The most days that get a bar each; a phone cannot show more. */
const MAX_DAILY = 31;

export const totals = (rows: { added: number; removed: number }[]) =>
  rows.reduce((sum, row) => ({ added: sum.added + row.added, removed: sum.removed + row.removed }), {
    added: 0,
    removed: 0,
  });

/** One bar a day, or for a long range one a week, counted back from its last day. */
export function buckets(daily: Analytics["daily"]): { unit: "day" | "week"; rows: FlowRow[] } {
  const unit = daily.length > MAX_DAILY ? "week" : "day";
  const size = unit === "week" ? 7 : 1;
  const rows: FlowRow[] = [];
  for (let end = daily.length; end > 0; end -= size) {
    const days = daily.slice(Math.max(0, end - size), end);
    const from = days[0].date;
    rows.unshift({ from, to: days[days.length - 1].date, label: dayLabel(from), ...totals(days) });
  }
  return { unit, rows };
}
