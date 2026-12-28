/**
 * Uniform unit display regardless of legacy stored values:
 * "pc" / "PCS" / "pcs" -> "pcs", "KG" / "kilogram" -> "kg".
 */
export function normalizeUnitDisplay(
  unit: string | null | undefined,
): string {
  const normalized = (unit ?? "").trim().toLowerCase();
  if (["pc", "pcs", "piece", "pieces"].includes(normalized)) return "pcs";
  if (["kg", "kilogram", "kilograms"].includes(normalized)) return "kg";
  return normalized;
}
