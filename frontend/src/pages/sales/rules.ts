import type { SaleItemOut, SaleOut } from "../../services/api/sales";
import type { SaleReturn, UserRole } from "../../types";
import { sumMoney } from "../../lib/format";

export const receiptNumber = (saleId: string): string => saleId.slice(0, 8).toUpperCase();

export const leftToReturn = (item: Pick<SaleItemOut, "quantity" | "returned_quantity">): number =>
  Math.max(0, item.quantity - item.returned_quantity);

/** The typed quantity, or null when it is not a whole number between 1 and max */
export function parseReturnQuantity(text: string, max: number): number | null {
  const quantity = Number(text);
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= max ? quantity : null;
}

/** What leaves the refund once the insurance company's part is taken out */
export const customerRefund = (r: Pick<SaleReturn, "refund_amount" | "insurer_part">): number =>
  sumMoney([r.refund_amount, -Number(r.insurer_part)]);

/** The server decides in the end; this only avoids offering what it would refuse */
export const canCancelSale = (
  sale: Pick<SaleOut, "status" | "created_at">,
  role: UserRole | undefined,
  now = new Date()
): boolean =>
  (role === "admin" || role === "pharmacist") &&
  sale.status === "completed" &&
  new Date(sale.created_at).toDateString() === now.toDateString();
