import { expect, test } from "vitest";
import { Medicine } from "../../types";
import { buildMedicinePayload, fromMedicine, newMedicine as emptyMedicine } from "./payload";
import {
  patchUnit,
  regenerateUnits,
  withCostPrice,
  withSellingPrice,
  withStripsPerBox,
  withPattern,
  suggestedPrices,
  withUnitsPerBox,
  withUnitsPerStrip,
} from "./packagingPricing";

/** A new medicine after typing a strip price of 40 and a strip cost of 32 */
const newMedicine = () => {
  const { form, pkg } = emptyMedicine();
  const priced = { ...form, selling_price: 40, purchase_price: 32 };
  return { form: priced, pkg: withCostPrice(withSellingPrice(pkg, priced, 40), priced, 32) };
};

const prices = (units: Array<{ sellingPrice: number; costPrice: number }>) => units.map((u) => [u.sellingPrice, u.costPrice]);

test("a strip price sets the box and unit prices", () => {
  const { form, pkg } = newMedicine();
  const sold = withSellingPrice(pkg, form, 50);
  const costed = withCostPrice(sold, { ...form, selling_price: 50 }, 30);
  expect(prices(costed.units)).toEqual([[50, 30], [150, 90], [5, 3]]);
});

test("quantities change the box and unit prices of a strip-priced medicine", () => {
  const { form, pkg } = newMedicine();
  const fourStrips = withStripsPerBox(pkg, form, 4);
  expect(prices(fourStrips.units)).toEqual([[40, 32], [160, 128], [4, 3.2]]);
  const eightUnits = withUnitsPerStrip(fourStrips, form, 8);
  expect(eightUnits.units.map((u) => u.conversionFactor)).toEqual([8, 32, 1]);
  expect(prices(eightUnits.units)).toEqual([[40, 32], [160, 128], [5, 4]]);
});

test("general products are priced by the box", () => {
  const start = newMedicine();
  const form = { ...start.form, product_type: "general", selling_price: 100, purchase_price: 60 };
  const pkg = withUnitsPerBox(withPattern(start.pkg, form, { template: "box_unit" }).pkg, form, 4);
  expect(prices(pkg.units)).toEqual([[100, 60], [25, 15]]);
  expect(buildMedicinePayload(form, pkg)).toMatchObject({ selling_price: 100, purchase_price: 60, base_unit_name: "Unit" });
});

test("a manual price survives until prices are recalculated", () => {
  const { form, pkg } = newMedicine();
  const custom = patchUnit(pkg, 2, { sellingPrice: 4.5, isCustomSellingPrice: true });
  expect(withSellingPrice(custom, form, 50).units[2].sellingPrice).toBe(4.5);
  expect(regenerateUnits(custom, form).units[2].sellingPrice).toBe(4);
});

test("the payload carries the strip price and drops empty references", () => {
  const { form, pkg } = newMedicine();
  const payload = buildMedicinePayload({ ...form, name: "Panadol", controlled_schedule: "schedule_1" }, pkg);
  expect(payload).toMatchObject({ name: "Panadol", selling_price: 40, purchase_price: 32, base_unit_name: "Unit" });
  expect(payload.category_id).toBeUndefined();
  expect(payload.controlled_schedule).toBeUndefined();
  expect(payload.package_units?.map((u) => [u.unit_name_en, u.conversion_factor, u.selling_price, u.purchase_price])).toEqual([
    ["Strip", 10, 40, 32],
    ["Box", 30, 120, 96],
    ["Unit", 1, 4, 3.2],
  ]);
});

test("saving an unchanged product keeps its prices", () => {
  const unit = (id: string, unit_name_en: string, unit_name_ar: string, factor: number, sell: number, cost: number) => ({
    id, unit_name_en, unit_name_ar, conversion_factor: factor, selling_price: sell, purchase_price: cost,
    is_base_unit: factor === 1, is_default_dispense: unit_name_en === "Strip", allow_selling: true,
  });
  const med: Medicine = {
    id: "m", name: "Augmentin", selling_price: 45, purchase_price: 33, minimum_stock: 5,
    requires_prescription: true, is_active: true,
    package_units: [unit("b", "Box", "علبة", 14, 85, 64), unit("s", "Strip", "شريط", 7, 45, 33), unit("u", "Unit", "وحدة", 1, 7, 5)],
  };
  const { form, pkg } = fromMedicine(med);
  const payload = buildMedicinePayload(form, pkg);
  expect(payload).toMatchObject({ selling_price: 45, purchase_price: 33 });
  expect(payload.package_units?.map((u) => [u.conversion_factor, u.selling_price, u.purchase_price])).toEqual([
    [7, 45, 33], [14, 85, 64], [1, 7, 5],
  ]);
});

const saved = (rows: Array<[string, number, number, number]>, extra: Partial<Medicine> = {}): Medicine => ({
  id: "m", name: "M", selling_price: rows[0][2], purchase_price: rows[0][3], minimum_stock: 5, requires_prescription: false, is_active: true,
  package_units: rows.map(([name, factor, sell, cost]) => ({
    id: name, unit_name_en: name, unit_name_ar: name, conversion_factor: factor, selling_price: sell, purchase_price: cost,
    is_base_unit: factor === 1, is_default_dispense: name === rows[0][0], allow_selling: true, barcode: `code-${name}`,
  })),
  ...extra,
});

test("a medicine without strips opens and recalculates with its own prices", () => {
  const { form, pkg } = fromMedicine(saved([["Box", 5, 200, 100], ["Unit", 1, 40, 20]]));
  expect([form.selling_price, form.purchase_price]).toEqual([200, 100]);
  expect(prices(withUnitsPerBox(pkg, form, 10).units)).toEqual([[200, 100], [20, 10]]);
  expect(prices(regenerateUnits(pkg, form).units)).toEqual([[200, 100], [40, 20]]);
  const single = fromMedicine(saved([["Unit", 1, 75, 50]]));
  expect([single.form.selling_price, single.form.purchase_price]).toEqual([75, 50]);
});

test("a product without a price opens with zero, and new products start empty", () => {
  expect(fromMedicine(saved([["Unit", 1, 0, 0]])).form.selling_price).toBe(0);
  const { form, pkg } = emptyMedicine();
  expect([form.selling_price, ...prices(pkg.units).flat()].every((p) => p === 0)).toBe(true);
});

test("reset suggests the strip, box and unit price of a strip-priced medicine", () => {
  const { form, pkg } = newMedicine();
  expect(pkg.units.map((u) => suggestedPrices(pkg, form, u))).toEqual([
    { selling: 40, cost: 32 }, { selling: 120, cost: 96 }, { selling: 4, cost: 3.2 },
  ]);
});

test("changing the pattern or type keeps the price of the box", () => {
  const { form, pkg } = newMedicine();
  const toBox = withPattern(pkg, form, { template: "box_unit" });
  expect(toBox.prices).toEqual({ selling_price: 120, purchase_price: 96 });
  const back = withPattern(toBox.pkg, { ...form, ...toBox.prices }, { template: "box_strip_unit" });
  expect(back.prices).toEqual({ selling_price: 40, purchase_price: 32 });
  expect(prices(back.pkg.units)).toEqual([[40, 32], [120, 96], [4, 3.2]]);
  expect(withPattern(pkg, form, { product_type: "general" }).prices.selling_price).toBe(120);
});

test("a new strip price leaves the cost of the box alone", () => {
  const { form, pkg } = newMedicine();
  expect(withSellingPrice(pkg, form, 50).units.map((u) => u.costPrice)).toEqual([32, 96, 3.2]);
});

test("recalculating keeps barcodes and what may be sold", () => {
  const { form, pkg } = fromMedicine(saved([["Box", 5, 200, 100], ["Unit", 1, 40, 20]]));
  const closed = patchUnit(pkg, 1, { allowSelling: false });
  expect(regenerateUnits(closed, form).units.map((u) => [u.barcode, u.allowSelling, u.isDefaultDispense])).toEqual([
    ["code-Box", true, true], ["code-Unit", false, false],
  ]);
});
