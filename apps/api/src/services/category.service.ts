import { db } from "../db/index.js";
import { categories } from "../db/schema.js";
import { eq, isNull, and } from "drizzle-orm";
import { normalizeCategoryMinQuantity } from "../lib/category.js";

interface CreateCategoryInput {
  name: string;
  description?: string;
  icon?: string;
  pricePerUnit: number;
  unit: string;
  /** Minimum order quantity for this service; 0 = no minimum. */
  minQuantity?: number;
  estimatedDurationDays: number;
}

export const categoryService = {
  async listActive() {
    const rows = await db
      .select()
      .from(categories)
      .where(and(eq(categories.isActive, true), isNull(categories.deletedAt)));
    return rows.map(normalizeCategoryMinQuantity);
  },

  async getById(id: string) {
    const [category] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)));

    return category ? normalizeCategoryMinQuantity(category) : null;
  },

  async create(input: CreateCategoryInput) {
    const [category] = await db
      .insert(categories)
      .values({
        name: input.name,
        description: input.description ?? null,
        icon: input.icon ?? "styler",
        pricePerUnit: input.pricePerUnit,
        unit: input.unit,
        minQuantity: String(input.minQuantity ?? 0),
        estimatedDurationDays: input.estimatedDurationDays,
      })
      .returning();

    return normalizeCategoryMinQuantity(category);
  },

  async update(id: string, input: Partial<CreateCategoryInput>) {
    const { minQuantity, ...rest } = input;
    const [category] = await db
      .update(categories)
      .set({
        ...rest,
        ...(minQuantity !== undefined
          ? { minQuantity: String(minQuantity) }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning();

    return category ? normalizeCategoryMinQuantity(category) : null;
  },

  async delete(id: string) {
    // Soft-delete + deactivate
    const [category] = await db
      .update(categories)
      .set({ deletedAt: new Date(), isActive: false })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning();

    return category ? normalizeCategoryMinQuantity(category) : null;
  },
};
