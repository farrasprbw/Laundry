import type { PaymentMethod } from "../types/api";

/**
 * "Belum Bayar" used to be stored as a payment method, but it is really a
 * payment status (Belum Lunas). During the transition it may still exist in
 * master data, so never offer it as a selectable method.
 */
export function isLegacyUnpaidMethod(
  method: Pick<PaymentMethod, "name"> | null | undefined,
): boolean {
  return method?.name.trim().toLowerCase() === "belum bayar";
}

/** Active, real payment methods that staff may choose for a paid order. */
export function selectablePaymentMethods(
  methods: PaymentMethod[],
): PaymentMethod[] {
  return methods.filter((pm) => pm.isActive && !isLegacyUnpaidMethod(pm));
}
