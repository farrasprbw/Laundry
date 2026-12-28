import { Router } from "express";
import { requireAuth, requireRole, type AuthRequest } from "../auth/middleware.js";
import { orderService } from "../services/order.service.js";
import {
  branchService,
  BranchScopeError,
  type OrderBranchScope,
} from "../services/branch.service.js";
import type { Response } from "express";

const router = Router();

router.use(requireAuth);

/**
 * Resolve the caller's order branch scope. Admins/super_admins cover all
 * branches (an optional ?branchId= narrows to one branch); workers are
 * isolated to their own branch, falling back to the sole active branch.
 */
async function resolveScope(req: AuthRequest): Promise<OrderBranchScope> {
  const requestedBranchId =
    typeof req.query.branchId === "string" ? req.query.branchId : null;
  return branchService.resolveOrderBranchScope(
    { role: req.user!.role, branchId: req.user!.branchId },
    requestedBranchId
  );
}

function sendError(res: Response, err: unknown, fallback: string) {
  if (err instanceof BranchScopeError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  const message = err instanceof Error ? err.message : fallback;
  return res.status(400).json({ error: message || fallback });
}

// GET /api/orders — list orders with pagination & filters (branch-scoped)
router.get("/", async (req: AuthRequest, res: Response) => {
  try {
    const scope = await resolveScope(req);

    const { status, paymentStatus, search, page, limit, dateFrom, dateTo } = req.query;
    const result = await orderService.list({
      status: status as string,
      paymentStatus: paymentStatus as string,
      search: search as string,
      page: page ? parseInt(page as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
      dateFrom: dateFrom as string,
      dateTo: dateTo as string,
      scope,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof BranchScopeError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error("[Order List Error]", { userId: req.user?.id, error: err });
    res.status(500).json({ error: "Failed to list orders" });
  }
});

// GET /api/orders/:id — order detail (prevent IDOR via branch scope)
router.get("/:id", async (req: AuthRequest, res: Response) => {
  try {
    const scope = await resolveScope(req);
    const order = await orderService.getById(req.params.id as string, scope);
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json(order);
  } catch (err) {
    if (err instanceof BranchScopeError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error("[Order Detail Error]", { orderId: req.params.id, userId: req.user?.id, error: err });
    res.status(500).json({ error: "Failed to get order" });
  }
});

// POST /api/orders — create new order (assigned to a real branch when possible)
router.post("/", async (req: AuthRequest, res: Response) => {
  try {
    const { customerId, items, notes, paymentMethodId, paymentStatus, discount, promotionId, pointsUsed, parfume, branchId } = req.body;
    if (!customerId || !items || !items.length) {
      return res.status(400).json({ error: "customerId and items are required" });
    }
    if (
      paymentMethodId !== undefined &&
      paymentMethodId !== null &&
      typeof paymentMethodId !== "string"
    ) {
      return res.status(400).json({ error: "paymentMethodId tidak valid" });
    }
    const orderBranchId = await branchService.resolveOrderCreationBranchId(
      { role: req.user!.role, branchId: req.user!.branchId },
      typeof branchId === "string" && branchId ? branchId : null
    );
    const order = await orderService.create({
      customerId, items, notes, paymentMethodId, paymentStatus,
      discount: discount ? Number(discount) : 0,
      promotionId,
      pointsUsed: pointsUsed ? Number(pointsUsed) : 0,
      parfume
    }, req.user!.id, orderBranchId);
    res.status(201).json(order);
  } catch (error: unknown) {
    sendError(res, error, "Failed to create order");
  }
});

// PUT /api/orders/:id — edit order (admin only, branch-scoped)
router.put("/:id", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const { items, notes, paymentMethodId, paymentStatus, discount, parfume } = req.body;
    if (
      paymentMethodId !== undefined &&
      paymentMethodId !== null &&
      typeof paymentMethodId !== "string"
    ) {
      return res.status(400).json({ error: "paymentMethodId tidak valid" });
    }
    const scope = await resolveScope(req);
    const order = await orderService.update(
      req.params.id as string,
      { items, notes, paymentMethodId, paymentStatus, discount: discount ? Number(discount) : 0, parfume },
      scope
    );
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json(order);
  } catch (error: unknown) {
    sendError(res, error, "Failed to update order");
  }
});

// PATCH /api/orders/:id/status — advance status (branch-scoped)
router.patch("/:id/status", async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: "status is required" });

    const scope = await resolveScope(req);
    const order = await orderService.updateStatus(req.params.id as string, status, scope);
    if (!order) return res.status(404).json({ error: "Order not found" });

    res.json(order);
  } catch (error: unknown) {
    sendError(res, error, "Failed to update order status");
  }
});

// PATCH /api/orders/:id/payment — update payment status + method atomically
// (branch-scoped). PAID requires a real active paymentMethodId; UNPAID
// clears the stored method.
router.patch("/:id/payment", async (req: AuthRequest, res: Response) => {
  try {
    const { paymentStatus, paymentMethodId } = req.body;
    if (!paymentStatus) return res.status(400).json({ error: "paymentStatus is required" });
    if (
      paymentMethodId !== undefined &&
      paymentMethodId !== null &&
      typeof paymentMethodId !== "string"
    ) {
      return res.status(400).json({ error: "paymentMethodId tidak valid" });
    }

    const scope = await resolveScope(req);
    const order = await orderService.updatePayment(
      req.params.id as string,
      paymentStatus,
      paymentMethodId,
      scope
    );
    if (!order) return res.status(404).json({ error: "Order not found" });

    res.json(order);
  } catch (error: unknown) {
    sendError(res, error, "Failed to update payment status");
  }
});

// DELETE /api/orders/:id — soft delete (admin only, branch-scoped)
router.delete("/:id", requireRole("admin", "super_admin"), async (req: AuthRequest, res: Response) => {
  try {
    const scope = await resolveScope(req);
    const order = await orderService.delete(req.params.id as string, scope);
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json({ message: "Order deleted", order });
  } catch (err) {
    if (err instanceof BranchScopeError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error("[Order Delete Error]", { orderId: req.params.id, userId: req.user?.id, error: err });
    res.status(500).json({ error: "Failed to delete order" });
  }
});

export default router;
