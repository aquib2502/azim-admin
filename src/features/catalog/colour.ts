/** "#rrggbb" from what was typed, with or without the "#", or null if it is not a colour code. */
export function normaliseHex(text: string): string | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(text.trim());
  return match ? `#${match[1].toLowerCase()}` : null;
}
