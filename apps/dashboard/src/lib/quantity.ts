/**
 * Quantity input helpers using the Indonesian comma decimal separator
 * for display (e.g. "1,7" kg) while keeping the numeric/API value a
 * plain number (1.7). Dot input ("1.7") is tolerated and normalized
 * to a comma for display.
 */

/** Keep only digits and decimal separators; normalize dots to commas. */
export function sanitizeQuantityInput(value: string): string {
  return value.replace(/[^0-9.,]/g, "").replace(/\./g, ",");
}

/**
 * Parse a quantity string ("1,7" or "1.7") into a number.
 * Returns null for empty, negative, or malformed values such as "1,7,5".
 */
export function parseQuantity(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:[.,]\d*)?$/.test(trimmed) && !/^[.,]\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export function isValidQuantity(value: string): boolean {
  const parsed = parseQuantity(value);
  return parsed !== null && parsed > 0;
}

/** Format a numeric quantity for display with a comma: 1.7 -> "1,7", 2 -> "2". */
export function formatQuantity(value: number | string): string {
  const parsed = typeof value === "number" ? value : parseQuantity(value);
  if (parsed === null || !Number.isFinite(parsed)) {
    return typeof value === "string" ? sanitizeQuantityInput(value) : "";
  }
  return String(parsed).replace(".", ",");
}
