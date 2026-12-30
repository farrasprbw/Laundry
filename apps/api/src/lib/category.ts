/**
 * Drizzle returns numeric columns as strings. Normalize a category's
 * minQuantity to a JSON number (0 when unset) for API consumers.
 */
export function normalizeCategoryMinQuantity<
  T extends { minQuantity?: string | number | null },
>(category: T): T & { minQuantity: number } {
  const parsed = Number(category.minQuantity ?? 0);
  return {
    ...category,
    minQuantity: Number.isFinite(parsed) && parsed > 0 ? parsed : 0,
  };
}
