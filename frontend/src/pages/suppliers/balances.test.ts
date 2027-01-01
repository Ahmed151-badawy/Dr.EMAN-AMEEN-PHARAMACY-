import { expect, test } from "vitest";
import { SupplierBalance } from "../../services/api/suppliers";
import { SupplierStatement, amountDue, totals } from "./balances";

const balance = (value: string) => ({ balance: value }) as SupplierBalance;
const statement = (value: string): SupplierStatement => ({
  balance: balance(value),
  orders: [{ purchase_id: "a", created_at: "", notes: null, received: "100.00", paid: "39.50", remaining: "60.50" }],
});

test("the amount starts at what is left to pay", () => {
  expect(amountDue(statement("250.10"), "")).toBe("250.10");
  expect(amountDue(statement("250.10"), "a")).toBe("60.50");
});

test("nothing is suggested when nothing is owed or known", () => {
  expect(amountDue(statement("-20.00"), "")).toBe("");
  expect(amountDue(statement("250.10"), "missing")).toBe("");
  expect(amountDue(undefined, "")).toBe("");
});

test("one supplier's credit does not hide the debt to another", () => {
  expect(totals([balance("100.10"), balance("0.20"), balance("-50.00")])).toEqual({ owed: 100.3, credit: 50 });
});
