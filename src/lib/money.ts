/**
 * Money is typed in rupees and kept as a whole number of paise. Only text and integers are used:
 * "90.50" is read as 90 rupees and 50 paise, never as the float 90.5 times 100.
 */

/** The most a PostgreSQL integer holds: ₹21,474,836.47. */
export const MAX_PAISE = 2_147_483_647;

export const RUPEES_FORMAT = "Use rupees with up to two decimals, like 1250 or 1250.50";

// Plain digits, or digits grouped by commas the Western way (1,250,000) or the Indian way
// (12,50,000), then up to two decimals. A comma anywhere else ("90,50") is refused, not guessed at.
const AMOUNT = /^(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})?(?:\.(\d{0,2}))?$/;

/**
 * Paise for a price typed in rupees, or null when blank ("price on request").
 * Throws an Error whose message can be shown beside the field.
 */
export function rupeesToPaise(text: string): number | null {
  const cleaned = text.trim().replace(/^₹\s*/, "");
  if (cleaned === "") return null;

  const match = AMOUNT.exec(cleaned);
  const whole = match?.[1]?.replace(/,/g, "") ?? "";
  const fraction = match?.[2] ?? "";
  if (!match || (whole === "" && fraction === "")) {
    throw new Error(RUPEES_FORMAT);
  }

  // Compared as text first, so a huge number cannot lose digits on the way to a float.
  const rupees = whole.replace(/^0+(?=\d)/, "") || "0";
  if (rupees.length > 8) throw new Error(tooMuch());
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
  if (paise > MAX_PAISE) throw new Error(tooMuch());
  return paise;
}

const tooMuch = () => `Use at most ${formatRupees(MAX_PAISE)}`;

/** Rupees for a field: 9000 → "90", 9050 → "90.50", null → "". */
export function paiseToRupees(paise: number | null): string {
  if (paise === null) return "";
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return rest === 0 ? String(rupees) : `${rupees}.${String(rest).padStart(2, "0")}`;
}

const display = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

/** For reading: 125000 → "₹1,250.00". */
export function formatRupees(paise: number): string {
  return display.format(paise / 100);
}

/** A price with a whole percentage taken off, to the nearest paisa (half up). */
export function discountedPaise(paise: number, percent: number): number {
  // An integer divided by 100 lands exactly on .5 when it should, so rounding is exact.
  return Math.round((paise * (100 - percent)) / 100);
}
