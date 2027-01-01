import { num, sumMoney } from "../../lib/format";
import { SupplierBalance, SupplierOpenOrder } from "../../services/api/suppliers";

export interface SupplierStatement {
  balance: SupplierBalance;
  orders: SupplierOpenOrder[];
}

/** What a payment should be unless the user types something else: the rest of the order, or the whole debt. */
export function amountDue(statement: SupplierStatement | undefined, orderId: string): string {
  const due = orderId
    ? statement?.orders.find((o) => o.purchase_id === orderId)?.remaining
    : statement?.balance.balance;
  return num(due) > 0 ? num(due).toFixed(2) : "";
}

/** Debts and credits are kept apart: one supplier's credit does not pay another. */
export const totals = (balances: SupplierBalance[]) => ({
  owed: sumMoney(balances.map((b) => Math.max(num(b.balance), 0))),
  credit: sumMoney(balances.map((b) => Math.max(-num(b.balance), 0))),
});

export const orderNumber = (id: string): string => `#${id.slice(0, 8).toUpperCase()}`;
