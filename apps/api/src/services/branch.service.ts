import { db } from "../db/index.js";
import { branches } from "../db/schema.js";
import { eq, isNull, and } from "drizzle-orm";

/**
 * Branch scope for order access.
 *
 * - `all`: admin/super_admin without a branch filter — every branch plus
 *   legacy orders whose branchId is still null.
 * - `branch`: restricted to one branch. `includeUnassigned` additionally
 *   matches legacy null-branch orders; that is only safe when the system
 *   has exactly one active branch, so null can only mean that branch.
 */
export type OrderBranchScope =
  | { kind: "all" }
  | { kind: "branch"; branchId: string; includeUnassigned: boolean };

export class BranchScopeError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "BranchScopeError";
    this.statusCode = statusCode;
  }
}

interface BranchScopedUser {
  role: string;
  branchId?: string | null;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isAdminRole(role: string): boolean {
  return role === "admin" || role === "super_admin";
}

export const branchService = {
  async listBranches() {
    return db
      .select()
      .from(branches)
      .where(and(isNull(branches.deletedAt), eq(branches.isActive, true)))
      .orderBy(branches.name);
  },

  async getBranchById(id: string) {
    const [b] = await db
      .select()
      .from(branches)
      .where(and(eq(branches.id, id), isNull(branches.deletedAt)));
    return b ?? null;
  },

  async getActiveBranchById(id: string) {
    if (!UUID_PATTERN.test(id)) return null;
    const [b] = await db
      .select()
      .from(branches)
      .where(
        and(
          eq(branches.id, id),
          isNull(branches.deletedAt),
          eq(branches.isActive, true)
        )
      );
    return b ?? null;
  },

  /**
   * Resolve which orders a user may see/act on.
   *
   * Admins see all branches (an explicit branchId narrows to that branch
   * only, excluding legacy unassigned orders). Workers are isolated to
   * their own branch; a worker without a branch falls back to the sole
   * active branch when there is exactly one, otherwise access is denied
   * with a clear 403 instead of silently returning nothing.
   */
  async resolveOrderBranchScope(
    user: BranchScopedUser,
    requestedBranchId?: string | null
  ): Promise<OrderBranchScope> {
    if (isAdminRole(user.role)) {
      if (requestedBranchId) {
        const branch = await this.getActiveBranchById(requestedBranchId);
        if (!branch) {
          throw new BranchScopeError(400, "Cabang tidak ditemukan atau sedang tidak aktif");
        }
        return {
          kind: "branch",
          branchId: branch.id,
          includeUnassigned: false,
        };
      }
      return { kind: "all" };
    }

    if (user.role !== "worker") {
      throw new BranchScopeError(403, "Peran ini tidak diizinkan mengakses pesanan");
    }

    const activeBranches = await this.listBranches();
    const soleBranch = activeBranches.length === 1 ? activeBranches[0] : null;

    if (user.branchId) {
      return {
        kind: "branch",
        branchId: user.branchId,
        // Legacy null-branch orders belong to this worker only when this
        // branch is the system's sole active branch.
        includeUnassigned: soleBranch?.id === user.branchId,
      };
    }

    if (soleBranch) {
      return {
        kind: "branch",
        branchId: soleBranch.id,
        includeUnassigned: true,
      };
    }

    throw new BranchScopeError(
      403,
      activeBranches.length === 0
        ? "Belum ada cabang aktif. Buat atau aktifkan cabang, lalu tetapkan pekerja ini ke cabang tersebut sebelum mengakses pesanan."
        : "Akun pekerja belum ditetapkan ke cabang. Tetapkan pekerja ini ke cabang sebelum mengakses pesanan."
    );
  },

  /**
   * Resolve the branch a newly created order belongs to.
   *
   * Workers always create into their own branch (or the sole active
   * branch). Admins may pass branchId explicitly, otherwise their own
   * assigned branch or the sole active branch is used. With multiple
   * active branches and no branch chosen, creation is rejected with a
   * clear 400 rather than producing an order no worker can see. When no
   * branch exists at all, null is kept so the pre-branch single-outlet
   * flow keeps working for admins.
   */
  async resolveOrderCreationBranchId(
    user: BranchScopedUser,
    requestedBranchId?: string | null
  ): Promise<string | null> {
    if (isAdminRole(user.role)) {
      if (requestedBranchId) {
        const branch = await this.getActiveBranchById(requestedBranchId);
        if (!branch) {
          throw new BranchScopeError(400, "Cabang tidak ditemukan atau sedang tidak aktif");
        }
        return branch.id;
      }

      if (user.branchId) {
        const ownBranch = await this.getActiveBranchById(user.branchId);
        if (ownBranch) return ownBranch.id;
      }

      const activeBranches = await this.listBranches();
      if (activeBranches.length === 1) return activeBranches[0].id;
      if (activeBranches.length === 0) return null;

      throw new BranchScopeError(
        400,
        "branchId wajib diisi jika ada beberapa cabang aktif. Pilih cabang untuk pesanan ini."
      );
    }

    if (user.role !== "worker") {
      throw new BranchScopeError(403, "Peran ini tidak diizinkan membuat pesanan");
    }

    if (user.branchId) {
      const ownBranch = await this.getBranchById(user.branchId);
      if (ownBranch) return ownBranch.id;
    }

    const activeBranches = await this.listBranches();
    if (activeBranches.length === 1) return activeBranches[0].id;

    throw new BranchScopeError(
      403,
      activeBranches.length === 0
        ? "Belum ada cabang aktif. Buat atau aktifkan cabang, lalu tetapkan pekerja ini ke cabang tersebut sebelum membuat pesanan."
        : "Akun pekerja belum ditetapkan ke cabang. Tetapkan pekerja ini ke cabang sebelum membuat pesanan."
    );
  },
};
