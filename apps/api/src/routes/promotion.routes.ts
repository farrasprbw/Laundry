import { Router } from "express";
import { promotionService } from "../services/promotion.service.js";
import { z } from "zod";
import { requireAuth } from "../auth/middleware.js";

export const promotionRouter = Router();

promotionRouter.use(requireAuth);

const createPromotionSchema = z.object({
  code: z
    .string({
      required_error: "Kode promosi wajib diisi",
      invalid_type_error: "Kode promosi harus berupa teks",
    })
    .min(3, "Kode promosi minimal 3 karakter"),
  description: z
    .string({ invalid_type_error: "Keterangan promosi harus berupa teks" })
    .optional(),
  discountType: z.enum(["PERCENTAGE", "FIXED"], {
    errorMap: () => ({
      message: "Jenis diskon harus PERCENTAGE atau FIXED",
    }),
  }),
  discountValue: z
    .number({
      required_error: "Nilai diskon wajib diisi",
      invalid_type_error: "Nilai diskon harus berupa angka",
    })
    .min(0, "Nilai diskon tidak boleh kurang dari 0"),
  minOrderValue: z
    .number({ invalid_type_error: "Nilai minimum pesanan harus berupa angka" })
    .min(0, "Nilai minimum pesanan tidak boleh kurang dari 0")
    .optional(),
  maxDiscount: z
    .number({ invalid_type_error: "Diskon maksimum harus berupa angka" })
    .min(0, "Diskon maksimum tidak boleh kurang dari 0")
    .optional(),
  validFrom: z
    .string({ invalid_type_error: "Tanggal mulai berlaku harus berupa teks" })
    .datetime("Format tanggal mulai berlaku tidak valid")
    .optional(),
  validUntil: z
    .string({ invalid_type_error: "Tanggal berakhir harus berupa teks" })
    .datetime("Format tanggal berakhir tidak valid")
    .optional(),
  isActive: z
    .boolean({ invalid_type_error: "Status aktif harus berupa benar atau salah" })
    .optional(),
});

promotionRouter.get("/", async (req, res) => {
  try {
    const promotions = await promotionService.listAll();
    res.json(promotions);
  } catch (error) {
    console.error("Failed to fetch promotions:", error);
    res.status(500).json({ error: "Gagal memuat daftar promosi" });
  }
});

promotionRouter.get("/active", async (req, res) => {
  try {
    const promotions = await promotionService.listActive();
    res.json(promotions);
  } catch (error) {
    console.error("Failed to fetch active promotions:", error);
    res.status(500).json({ error: "Gagal memuat promosi aktif" });
  }
});

promotionRouter.get("/:id", async (req, res) => {
  try {
    const promotion = await promotionService.getById(req.params.id);
    if (!promotion) {
      return res.status(404).json({ error: "Promosi tidak ditemukan" });
    }
    res.json(promotion);
  } catch (error) {
    console.error("Failed to fetch promotion:", error);
    res.status(500).json({ error: "Gagal memuat promosi" });
  }
});

promotionRouter.post("/", async (req, res) => {
  try {
    const data = createPromotionSchema.parse(req.body);
    const existing = await promotionService.getByCode(data.code);
    if (existing) {
      return res.status(400).json({ error: "Kode promosi sudah digunakan" });
    }
    const promotion = await promotionService.create({
      ...data,
      validFrom: data.validFrom ? new Date(data.validFrom) : undefined,
      validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
    });
    res.status(201).json(promotion);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error("Failed to create promotion:", error);
    res.status(500).json({ error: "Gagal membuat promosi" });
  }
});

promotionRouter.patch("/:id", async (req, res) => {
  try {
    const data = createPromotionSchema.partial().parse(req.body);
    if (data.code) {
      const existing = await promotionService.getByCode(data.code);
      if (existing && existing.id !== req.params.id) {
        return res.status(400).json({ error: "Kode promosi sudah digunakan" });
      }
    }
    const promotion = await promotionService.update(req.params.id, {
      ...data,
      validFrom: data.validFrom ? new Date(data.validFrom) : undefined,
      validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
    });
    if (!promotion) {
      return res.status(404).json({ error: "Promosi tidak ditemukan" });
    }
    res.json(promotion);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error("Failed to update promotion:", error);
    res.status(500).json({ error: "Gagal memperbarui promosi" });
  }
});

promotionRouter.delete("/:id", async (req, res) => {
  try {
    const promotion = await promotionService.delete(req.params.id);
    if (!promotion) {
      return res.status(404).json({ error: "Promosi tidak ditemukan" });
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Failed to delete promotion:", error);
    res.status(500).json({ error: "Gagal menghapus promosi" });
  }
});
