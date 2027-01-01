import { num } from "../../lib/format";

/** Below zero the pharmacy owes the customer, for example when something is returned after the debt was paid */
export const isInFavour = (balance: number | string | null | undefined): boolean => num(balance) < 0;

export type PaymentProblem = "paymentAmountPositive" | "paymentAmountExceedsDebt";

export function paymentProblem(amountText: string, owed: number): PaymentProblem | null {
  const piastres = Math.round(Number(amountText) * 100);
  if (!(piastres > 0)) return "paymentAmountPositive";
  return piastres > Math.round(owed * 100) ? "paymentAmountExceedsDebt" : null;
}
