/**
 * Indonesian rupiah formatting: dot thousand separators, no decimals.
 * Examples: 15000 -> "15.000", 1700000 -> "Rp 1.700.000".
 * This is intentionally separate from quantity formatting, which uses a
 * comma decimal separator (1,7 kg).
 */

const groupFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Grouped digits only, e.g. 15000 -> "15.000". */
export function formatMoneyAmount(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  return groupFormatter.format(Math.trunc(amount));
}

/** Full nominal display, e.g. 15000 -> "Rp 15.000". */
export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return "Rp 0";
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rp ${formatMoneyAmount(Math.abs(amount))}`;
}

/**
 * Format raw user typing as a money input value. Only digits are kept,
 * leading zeros are collapsed, and dot thousand separators are inserted:
 * "15000" -> "15.000", "Rp 1.700.000" -> "1.700.000", "" -> "".
 */
export function sanitizeMoneyInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  return formatMoneyAmount(Number(digits));
}

/** Format an existing numeric amount for editing in a money input. */
export function formatMoneyInput(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "";
  }
  if (amount === 0) return "0";
  return formatMoneyAmount(Math.abs(amount));
}

/** Parse a formatted money input back to integer rupiah. Empty -> 0. */
export function parseMoneyInput(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (!digits) return 0;
  const amount = Number(digits);
  return Number.isFinite(amount) ? Math.trunc(amount) : 0;
}
