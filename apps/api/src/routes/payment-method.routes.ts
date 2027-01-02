import { Router } from "express";
import { requireAuth, requireRole, type AuthRequest } from "../auth/middleware.js";
import { paymentMethodService } from "../services/payment-method.service.js";
import type { Response } from "express";

const router = Router();

// GET routes: any authenticated user
router.get("/", requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const methods = await paymentMethodService.listActive();
    res.json(methods);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat daftar metode pembayaran" });
  }
});

router.get("/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const method = await paymentMethodService.getById(req.params.id as string);
    if (!method) { res.status(404).json({ error: "Metode pembayaran tidak ditemukan" }); return; }
    res.json(method);
  } catch (error: unknown) {
    const err = error as Error & { code?: string };
    res.status(400).json({ error: err.message || "Gagal membuat metode pembayaran" });
  }
});

// CUD routes: admin or super_admin only
router.post("/", requireAuth, requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ error: "Data wajib belum lengkap: name" }); return;
    }
    const method = await paymentMethodService.create({ name });
    res.status(201).json(method);
  } catch (error: unknown) {
    const err = error as Error & { code?: string };
    if (err?.code === "23505") {
      res.status(409).json({ error: "Metode pembayaran dengan nama ini sudah ada" }); return;
    }
    res.status(500).json({ error: "Gagal membuat metode pembayaran" });
  }
});

router.put("/:id", requireAuth, requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const method = await paymentMethodService.update(req.params.id as string, req.body);
    if (!method) { res.status(404).json({ error: "Metode pembayaran tidak ditemukan" }); return; }
    res.json(method);
  } catch (error: unknown) {
    const err = error as Error & { code?: string };
    if (err?.code === "23505") {
      res.status(409).json({ error: "Metode pembayaran dengan nama ini sudah ada" }); return;
    }
    res.status(500).json({ error: "Gagal memperbarui metode pembayaran" });
  }
});

router.delete("/:id", requireAuth, requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const method = await paymentMethodService.delete(req.params.id as string);
    if (!method) { res.status(404).json({ error: "Metode pembayaran tidak ditemukan" }); return; }
    res.json({ message: "Metode pembayaran berhasil dihapus", method });
  } catch (error: unknown) {
    const err = error as Error;
    res.status(400).json({ error: err.message || "Gagal memperbarui metode pembayaran" });
  }
});

export default router;
