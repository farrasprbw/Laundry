import { Router } from "express";
import { requireAuth, requireRole, type AuthRequest } from "../auth/middleware.js";
import { categoryService } from "../services/category.service.js";
import type { Response } from "express";

const router = Router();

/**
 * Parse minQuantity from a request body. Accepts a number or a numeric
 * string with comma/dot decimal ("2,5" / "2.5"). Returns undefined when
 * the field is absent, null when present but invalid.
 */
function parseMinQuantity(value: unknown): number | undefined | null {
  if (value === undefined) return undefined;
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d+(?:[.,]\d+)?$/.test(value.trim())
        ? Number(value.trim().replace(",", "."))
        : NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  // numeric(10,2): at most 2 decimal places, no silent rounding.
  if (Math.round(parsed * 100) !== parsed * 100 && Math.abs(parsed * 100 - Math.round(parsed * 100)) > 1e-9) {
    return null;
  }
  return parsed;
}

const MIN_QUANTITY_ERROR =
  "Minimum jumlah tidak valid (harus angka 0 atau lebih, contoh 2,5)";

// GET routes: any authenticated user (for dropdown selectors)
router.get("/", requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const categories = await categoryService.listActive();
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat daftar kategori" });
  }
});

router.get("/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const category = await categoryService.getById(req.params.id as string);
    if (!category) { res.status(404).json({ error: "Kategori tidak ditemukan" }); return; }
    res.json(category);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat kategori" });
  }
});

// CUD routes: admin or super_admin only
router.post("/", requireAuth, requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, icon, pricePerUnit, unit, estimatedDurationDays } = req.body;
    if (!name || !pricePerUnit || !unit || !estimatedDurationDays) {
      res.status(400).json({ error: "Data wajib belum lengkap: name, pricePerUnit, unit, estimatedDurationDays" }); return;
    }
    const minQuantity = parseMinQuantity(req.body.minQuantity);
    if (minQuantity === null) {
      res.status(400).json({ error: MIN_QUANTITY_ERROR }); return;
    }
    const category = await categoryService.create({
      name, description, icon, pricePerUnit, unit, estimatedDurationDays,
      minQuantity: minQuantity ?? 0,
    });
    res.status(201).json(category);
  } catch (err) {
    res.status(500).json({ error: "Gagal membuat kategori" });
  }
});

router.put("/:id", requireAuth, requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const minQuantity = parseMinQuantity(req.body.minQuantity);
    if (minQuantity === null) {
      res.status(400).json({ error: MIN_QUANTITY_ERROR }); return;
    }
    const { name, description, icon, pricePerUnit, unit, estimatedDurationDays } = req.body;
    const category = await categoryService.update(req.params.id as string, {
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(icon !== undefined ? { icon } : {}),
      ...(pricePerUnit !== undefined ? { pricePerUnit } : {}),
      ...(unit !== undefined ? { unit } : {}),
      ...(estimatedDurationDays !== undefined ? { estimatedDurationDays } : {}),
      ...(minQuantity !== undefined ? { minQuantity } : {}),
    });
    if (!category) { res.status(404).json({ error: "Kategori tidak ditemukan" }); return; }
    res.json(category);
  } catch (err) {
    res.status(500).json({ error: "Gagal memperbarui kategori" });
  }
});

router.delete("/:id", requireAuth, requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const category = await categoryService.delete(req.params.id as string);
    if (!category) { res.status(404).json({ error: "Kategori tidak ditemukan" }); return; }
    res.json({ message: "Kategori berhasil dihapus", category });
  } catch (err) {
    res.status(500).json({ error: "Gagal menghapus kategori" });
  }
});

export default router;
