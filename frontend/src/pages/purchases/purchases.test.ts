import { describe, expect, test } from "vitest";
import { Medicine, PurchaseItem } from "../../types";
import { baseQuantity, emptyLine, lineTotal, orderItems, withMedicine, withUnit } from "./order";
import { leavesRest, newArrival, receivePayload } from "./receiving";

const medicine = {
  id: "m",
  purchase_price: "60.00",
  package_units: [
    { id: "tablet", conversion_factor: "1.0000", purchase_price: "2.00", is_base_unit: true },
    { id: "box", conversion_factor: "30.0000", purchase_price: "60.00" },
    { id: "strip", conversion_factor: "10.0000", purchase_price: "0.00" },
    { id: "old", conversion_factor: "100.0000", purchase_price: "1.00", is_active: false },
  ],
} as unknown as Medicine;

describe("ordering", () => {
  const line = withMedicine(emptyLine(1), medicine);

  test("the largest active package and its own cost come first", () => {
    expect(line).toMatchObject({ unitId: "box", price: "60.00" });
    expect(baseQuantity(line)).toBe(300);
    expect(lineTotal(line)).toBe(600);
  });

  test("changing the package takes its cost, or none when unknown", () => {
    expect(withUnit(line, "tablet").price).toBe("2.00");
    expect(withUnit(line, "strip").price).toBe("");
  });

  test("the chosen package is sent", () => {
    expect(orderItems([withUnit(line, "tablet")])).toEqual([
      { medicine_id: "m", package_unit_id: "tablet", quantity: 10, unit_price: 2 },
    ]);
    expect(orderItems([line, emptyLine(2)])).toBeNull();
    expect(orderItems([{ ...line, quantity: "0" }])).toBeNull();
  });

  test("a product without packages uses its own cost", () => {
    const plain = withMedicine(emptyLine(1), { ...medicine, package_units: [] });
    expect(plain).toMatchObject({ unitId: "", price: "60.00" });
    expect(orderItems([plain])?.[0].package_unit_id).toBeNull();
  });
});

describe("receiving", () => {
  const a = { id: "a", quantity: 10 } as PurchaseItem;
  const b = { id: "b", quantity: 5 } as PurchaseItem;
  const with_ = (changes: Record<string, object>) => (i: PurchaseItem) => ({
    ...newArrival(i),
    expiry: "2027-01-31",
    ...changes[i.id],
  });

  test("everything expected is the default", () => {
    expect(leavesRest([a, b], with_({}))).toBe(false);
    expect(receivePayload([a, b], with_({}))?.items).toEqual([
      { purchase_item_id: "a", quantity: 10, expiry_date: "2027-01-31", batch_number: null },
      { purchase_item_id: "b", quantity: 5, expiry_date: "2027-01-31", batch_number: null },
    ]);
  });

  test("a line can be short or left out", () => {
    const partial = with_({ a: { quantity: "4" }, b: { arrived: false } });
    expect(leavesRest([a, b], partial)).toBe(true);
    expect(receivePayload([a, b], partial)?.items.map((i) => [i.purchase_item_id, i.quantity])).toEqual([["a", 4]]);
  });

  test("the expiry date is never guessed", () => {
    expect(receivePayload([a], newArrival)).toBeNull();
  });

  test("wrong quantities are refused", () => {
    for (const quantity of ["0", "11", "2.5", ""]) expect(receivePayload([a], with_({ a: { quantity } }))).toBeNull();
    expect(receivePayload([a], with_({ a: { arrived: false } }))).toBeNull();
  });
});
