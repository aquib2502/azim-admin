/** Days are India days, whatever the device is set to. A day is "YYYY-MM-DD". */

export const PRESETS = [7, 30, 90] as const;
export type Preset = (typeof PRESETS)[number];

const india = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const kolkataToday = (now = new Date()) => india.format(now);

/** The last `days` days up to and including `today`: never reversed, never near the API's 366. */
export function presetRange(days: Preset, today: string): { from: string; to: string } {
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  return { from: from.toISOString().slice(0, 10), to: today };
}

// A day has no time zone of its own: read and written as UTC, so it cannot move.
const short = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });

/** "4 Dec" */
export const dayLabel = (day: string) => short.format(new Date(`${day}T00:00:00Z`));
