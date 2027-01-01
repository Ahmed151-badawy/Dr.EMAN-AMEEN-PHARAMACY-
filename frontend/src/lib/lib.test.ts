import { expect, test } from "vitest";
import { money, sumMoney } from "./format";
import { newRequestId } from "./requestId";

test("money is added without rounding noise", () => {
  expect(sumMoney(["0.10", 0.2])).toBe(0.3);
  expect(money("1234.5")).toBe("1,234.50");
  expect(money(null)).toBe("0.00");
});

test("request ids are valid and different", () => {
  const ids = new Set(Array.from({ length: 500 }, newRequestId));
  expect(ids.size).toBe(500);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
