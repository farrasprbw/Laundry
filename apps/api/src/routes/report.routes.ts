import { Router } from "express";
import { requireAuth, requireRole, type AuthRequest } from "../auth/middleware.js";
import { reportService } from "../services/report.service.js";
import type { Response } from "express";

const router = Router();
router.use(requireAuth);

// Dashboard endpoints — any authenticated user
router.get("/dashboard-stats", async (_req: AuthRequest, res: Response) => {
  try {
    const stats = await reportService.getDashboardStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat statistik dashboard" });
  }
});

router.get("/financial-trend", async (req: AuthRequest, res: Response) => {
  try {
    const period = req.query.period ? parseInt(req.query.period as string) : 7;
    const trend = await reportService.getFinancialTrend(period);
    res.json(trend);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat tren keuangan" });
  }
});

router.get("/recent-orders", async (_req: AuthRequest, res: Response) => {
  try {
    const orders = await reportService.getRecentOrders();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat pesanan terbaru" });
  }
});

router.get("/pending-pickups", async (_req: AuthRequest, res: Response) => {
  try {
    const pickups = await reportService.getPendingPickups();
    res.json(pickups);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat daftar cucian yang belum diambil" });
  }
});

// Report endpoints — admin & super_admin
router.get("/transactions", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const transactions = await reportService.getTransactions(dateFrom as string | undefined, dateTo as string | undefined);
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat transaksi" });
  }
});

router.get("/summary", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.query;
    if (!dateFrom || !dateTo) { res.status(400).json({ error: "dateFrom dan dateTo wajib diisi" }); return; }
    const summary = await reportService.getSummary(dateFrom as string, dateTo as string);
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat ringkasan laporan" });
  }
});

router.get("/export", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.query;
    if (!dateFrom || !dateTo) { res.status(400).json({ error: "dateFrom dan dateTo wajib diisi" }); return; }
    const buffer = await reportService.exportExcel(dateFrom as string, dateTo as string);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=report_${dateFrom}_${dateTo}.xlsx`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "Gagal mengekspor laporan" });
  }
});

router.get("/category-breakdown", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const data = await reportService.getCategoryBreakdown(dateFrom as string | undefined, dateTo as string | undefined);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat rincian per kategori" });
  }
});

router.get("/payment-breakdown", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const data = await reportService.getPaymentBreakdown(dateFrom as string | undefined, dateTo as string | undefined);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat rincian per metode pembayaran" });
  }
});

router.get("/monthly-comparison", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const months = req.query.months ? parseInt(req.query.months as string) : 6;
    const data = await reportService.getMonthlyComparison(months);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Gagal memuat perbandingan bulanan" });
  }
});

export default router;
