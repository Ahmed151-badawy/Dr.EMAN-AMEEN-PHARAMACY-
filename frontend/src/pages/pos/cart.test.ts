import { expect, test } from "vitest";
import type { Medicine } from "../../types";
import { addLine, cartTotals, changeLineUnit, insuranceSplit, lineStillSold, lineTotal, shortMedicines, toItems } from "./cart";

const unit = (id: string, factor: number, price: string, extra = {}) => ({
  id, unit_name_en: id, unit_name_ar: id, conversion_factor: factor, selling_price: price as unknown as number,
  is_base_unit: factor === 1, is_default_dispense: false, allow_selling: true, is_active: true, ...extra,
});
const medicine: Medicine = {
  id: "m", name: "Panadol", selling_price: 30, purchase_price: 0, minimum_stock: 0, requires_prescription: false,
  is_active: true, sellable_stock: 25, package_units: [unit("box", 20, "30.00"), unit("strip", 10, "15.10")],
};

test("each line is rounded to the piastre, half up, before adding", () => {
  expect(lineTotal(3, "0.10")).toBe(0.3);
  expect(lineTotal(1, 1.005)).toBe(1.01);
  const items = [{ quantity: 1, unitPrice: 0.335 }, { quantity: 1, unitPrice: 0.335 }];
  expect(cartTotals(items, "").total).toBe(0.68);
  expect(cartTotals([{ quantity: 3, unitPrice: "19.99" }, { quantity: 7, unitPrice: "0.35" }], "2.42")).toMatchObject({
    subtotal: 62.42, discount: 2.42, total: 60, discountValid: true,
  });
});

test("discount limits", () => {
  const items = [{ quantity: 1, unitPrice: 200 }];
  expect(cartTotals(items, "10", 5).needsApproval).toBe(false);
  expect(cartTotals(items, "10.01", 5).needsApproval).toBe(true);
  expect(cartTotals(items, "200", 100).needsApproval).toBe(false);
  expect(cartTotals(items, "200").needsApproval).toBe(false);
  expect(cartTotals(items, "200.01", 100)).toMatchObject({ discountValid: false, total: 0 });
  expect(cartTotals([], "", 0)).toMatchObject({ total: 0, discountValid: true, needsApproval: false });
});

test("insurance covers more than nothing and no more than the total", () => {
  expect(insuranceSplit(100.3, "80.1")).toEqual({ valid: true, covered: 80.1, customerPays: 20.2 });
  expect(insuranceSplit(100, "100")).toMatchObject({ valid: true, customerPays: 0 });
  expect(insuranceSplit(100, "100.01")).toMatchObject({ valid: false, customerPays: 100 });
  expect(insuranceSplit(100, "").valid).toBe(false);
});

test("lines of the same medicine and unit are merged without changing the old cart", () => {
  const box = { medicineId: "m", unitId: "box", quantity: 1 };
  const strip = { medicineId: "m", unitId: "strip", quantity: 2 };
  expect(addLine([box], box)).toEqual([{ ...box, quantity: 2 }]);
  expect(box.quantity).toBe(1);
  expect(changeLineUnit([box, strip], "m_strip", "box")).toEqual([{ ...box, quantity: 3 }]);
  expect(changeLineUnit([strip], "m_strip", "box")).toEqual([{ ...strip, unitId: "box" }]);
});

test("a remembered line is priced from the server and checked against it", () => {
  const strip = { medicineId: "m", unitId: "strip", quantity: 2 };
  expect(toItems([strip, { ...strip, medicineId: "gone" }], { m: medicine }).map((i) => i.unitPrice)).toEqual([15.1]);
  expect(lineStillSold(strip, medicine)).toBe(true);
  expect(lineStillSold(strip, null)).toBe(false);
  expect(lineStillSold(strip, { ...medicine, is_active: false })).toBe(false);
  expect(lineStillSold({ ...strip, unitId: "old" }, medicine)).toBe(false);
  expect(lineStillSold({ ...strip, unitId: null }, { ...medicine, package_units: [] })).toBe(true);
});

test("stock is compared in base units over all lines", () => {
  const lines = [{ medicineId: "m", unitId: "box", quantity: 1 }];
  expect(shortMedicines(toItems(lines, { m: medicine })).size).toBe(0);
  lines.push({ medicineId: "m", unitId: "strip", quantity: 1 });
  expect(shortMedicines(toItems(lines, { m: medicine })).has("m")).toBe(true);
});
