import { num } from "../../lib/format";
import { PurchaseItemRequestPayload } from "../../services/api/purchases";
import { Medicine, MedicinePackageUnit } from "../../types";

export interface OrderLine {
  key: number;
  medicine: Medicine | null;
  /** Package being bought; "" for a product without packages */
  unitId: string;
  quantity: string;
  price: string;
}

export const emptyLine = (key: number): OrderLine => ({ key, medicine: null, unitId: "", quantity: "10", price: "" });

/** Packages that can be bought, largest first */
export const buyingUnits = (medicine: Medicine | null): MedicinePackageUnit[] =>
  (medicine?.package_units ?? [])
    .filter((u) => u.id && u.is_active !== false && num(u.conversion_factor) > 0)
    .sort((a, b) => num(b.conversion_factor) - num(a.conversion_factor));

export const lineUnit = (line: OrderLine): MedicinePackageUnit | undefined =>
  buyingUnits(line.medicine).find((u) => u.id === line.unitId);

/** The saved cost of exactly this package. Unknown stays empty, so nobody orders at the price of another package. */
const savedPrice = (price: number | null | undefined): string => (num(price) > 0 ? num(price).toFixed(2) : "");

export function withMedicine(line: OrderLine, medicine: Medicine): OrderLine {
  const units = buyingUnits(medicine);
  const unit = units[0];
  // With a single package the product's own cost can only mean that package
  const productPrice = units.length <= 1 ? savedPrice(medicine.purchase_price) : "";
  return {
    ...line,
    medicine,
    unitId: unit?.id ?? "",
    price: savedPrice(unit?.purchase_price) || productPrice,
  };
}

export function withUnit(line: OrderLine, unitId: string): OrderLine {
  const next = { ...line, unitId };
  return { ...next, price: savedPrice(lineUnit(next)?.purchase_price) };
}

/** Smallest units in the line, or null when that is not a whole number */
export function baseQuantity(line: OrderLine): number | null {
  const total = num(line.quantity) * num(lineUnit(line)?.conversion_factor ?? 1);
  return Number.isInteger(total) && total > 0 ? total : null;
}

export const lineTotal = (line: OrderLine): number => Math.round(num(line.quantity) * Math.round(num(line.price) * 100)) / 100;

/** null while a line is incomplete */
export function orderItems(lines: OrderLine[]): PurchaseItemRequestPayload[] | null {
  if (lines.some((l) => !l.medicine || baseQuantity(l) === null || !Number.isInteger(num(l.quantity)))) return null;
  return lines.map((l) => ({
    medicine_id: l.medicine!.id,
    package_unit_id: l.unitId || null,
    quantity: num(l.quantity),
    unit_price: num(l.price),
  }));
}
