import { expect, test } from "vitest";
import { canCancelSale, customerRefund, leftToReturn, parseReturnQuantity } from "./rules";

test("only what was not returned yet can be returned", () => {
  expect(leftToReturn({ quantity: 5, returned_quantity: 2 })).toBe(3);
  expect(leftToReturn({ quantity: 5, returned_quantity: 5 })).toBe(0);
  expect(parseReturnQuantity("3", 3)).toBe(3);
  for (const bad of ["", "0", "-1", "1.5", "4", "x"]) expect(parseReturnQuantity(bad, 3)).toBeNull();
});

test("the insurance company's part is not handed to the customer", () => {
  expect(customerRefund({ refund_amount: "100.10", insurer_part: "80.00" })).toBe(20.1);
  expect(customerRefund({ refund_amount: "45.00", insurer_part: "0.00" })).toBe(45);
});

test("only a completed sale from today can be cancelled, by an admin or pharmacist", () => {
  const now = new Date(2027, 0, 10, 15);
  const sale = { status: "completed" as const, created_at: new Date(2027, 0, 10, 0, 5).toISOString() };
  expect(canCancelSale(sale, "admin", now)).toBe(true);
  expect(canCancelSale(sale, "pharmacist", now)).toBe(true);
  expect(canCancelSale(sale, "cashier", now)).toBe(false);
  expect(canCancelSale({ ...sale, status: "partially_returned" }, "admin", now)).toBe(false);
  expect(canCancelSale({ ...sale, created_at: new Date(2027, 0, 9, 23, 55).toISOString() }, "admin", now)).toBe(false);
});
