import { expect, test } from "vitest";
import { isInFavour, paymentProblem } from "./balance";

test("a balance below zero is in the customer's favour", () => {
  expect(isInFavour("-10.50")).toBe(true);
  expect(isInFavour("0.00")).toBe(false);
  expect(isInFavour(25)).toBe(false);
});

test("a payment is more than zero and not above the debt", () => {
  expect(paymentProblem("100.10", 100.1)).toBeNull();
  expect(paymentProblem("100.11", 100.1)).toBe("paymentAmountExceedsDebt");
  for (const bad of ["", "0", "-5", "x"]) expect(paymentProblem(bad, 100)).toBe("paymentAmountPositive");
});
