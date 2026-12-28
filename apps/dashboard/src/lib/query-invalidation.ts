import type { QueryClient } from "@tanstack/react-query";

/**
 * Invalidate every query family whose data is derived from orders, and wait
 * for the active ones to refetch.
 *
 * Awaiting matters: mutation `onSuccess` callbacks that only *fire*
 * invalidateQueries let `mutateAsync` resolve (and modals close / success
 * toasts show) while the visible list still shows pre-mutation rows, which
 * looks like the list never refreshed. Returning this promise from
 * `onSuccess` makes React Query wait for the refetches first.
 *
 * Prefix keys match the filtered/paginated list keys, e.g.
 * ["orders", { status, page, ... }], ["orders", "process"],
 * ["customers", { search, page, ... }], ["dashboard", "stats"],
 * ["receivables", "summary"], ["reports", "summary", ...].
 */
export async function invalidateOrderRelatedQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["orders"] }),
    queryClient.invalidateQueries({ queryKey: ["customers"] }),
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["receivables"] }),
    queryClient.invalidateQueries({ queryKey: ["reports"] }),
  ]);
}

/**
 * Invalidate every query family whose data is derived from customers
 * (customer list/pickers, order rows showing the customer name, dashboard
 * top customers, receivables grouped by customer), awaiting refetches.
 */
export async function invalidateCustomerRelatedQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["customers"] }),
    queryClient.invalidateQueries({ queryKey: ["orders"] }),
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["receivables"] }),
  ]);
}
