import { num } from "../../lib/format";
import { getDefaultDispenseUnit } from "../../utils/packaging";
import type { Medicine, MedicinePackageUnit } from "../../types";

/** What is remembered for a line; names, prices and stock always come from the server. */
export interface CartLine {
  medicineId: string;
  unitId: string | null;
  quantity: number;
}

export interface CartItem extends CartLine {
  key: string;
  medicine: Medicine;
  unit: MedicinePackageUnit | null;
  unitPrice: number;
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  total: number;
  discountValid: boolean;
  /** The discount is above what this seller may give alone */
  needsApproval: boolean;
}

const piastres = (value: number | string | null | undefined): number => Math.round(num(value) * 100);

export const lineKey = (line: Pick<CartLine, "medicineId" | "unitId">): string => `${line.medicineId}_${line.unitId ?? "base"}`;

export const sellableUnits = (medicine: Medicine): MedicinePackageUnit[] =>
  (medicine.package_units ?? []).filter((u) => u.allow_selling !== false && u.is_active !== false);

/** Rounded to the piastre like the server does, half up. */
export const lineTotal = (quantity: number, unitPrice: number | string): number =>
  Math.round((Math.round(num(unitPrice) * 10000) * quantity) / 100) / 100;

export function cartTotals(
  items: Array<{ quantity: number; unitPrice: number | string }>,
  discountText: string,
  maxDiscountPercent?: number
): CartTotals {
  const subtotal = items.reduce((sum, item) => sum + piastres(lineTotal(item.quantity, item.unitPrice)), 0);
  const asked = piastres(discountText);
  const discount = Math.min(Math.max(asked, 0), subtotal);
  return {
    subtotal: subtotal / 100,
    discount: discount / 100,
    total: (subtotal - discount) / 100,
    discountValid: asked >= 0 && asked <= subtotal,
    needsApproval: maxDiscountPercent !== undefined && discount * 100 > maxDiscountPercent * subtotal + 1e-6,
  };
}

/** How an insured sale is shared; the customer's part is paid now in cash. */
export function insuranceSplit(total: number, coveredText: string) {
  const covered = piastres(coveredText);
  const due = piastres(total);
  const valid = covered > 0 && covered <= due;
  return { valid, covered: covered / 100, customerPays: (valid ? due - covered : due) / 100 };
}

/** Adds a line, or adds to the quantity when the same medicine and unit is already there. */
export function addLine(lines: CartLine[], added: CartLine): CartLine[] {
  const key = lineKey(added);
  return lines.some((l) => lineKey(l) === key)
    ? lines.map((l) => (lineKey(l) === key ? { ...l, quantity: l.quantity + added.quantity } : l))
    : [...lines, added];
}

export function changeLineUnit(lines: CartLine[], key: string, unitId: string): CartLine[] {
  const line = lines.find((l) => lineKey(l) === key);
  if (!line || line.unitId === unitId) return lines;
  const moved = { ...line, unitId };
  return lines.some((l) => lineKey(l) === lineKey(moved))
    ? addLine(lines.filter((l) => l !== line), moved)
    : lines.map((l) => (l === line ? moved : l));
}

/** Can a remembered line still be sold in the same unit? */
export function lineStillSold(line: CartLine, medicine: Medicine | null | undefined): boolean {
  if (!medicine?.is_active) return false;
  return line.unitId ? sellableUnits(medicine).some((u) => u.id === line.unitId) : !getDefaultDispenseUnit(medicine.package_units);
}

export function toItems(lines: CartLine[], medicines: Record<string, Medicine>): CartItem[] {
  return lines.flatMap((line) => {
    const medicine = medicines[line.medicineId];
    if (!medicine) return [];
    const unit = medicine.package_units?.find((u) => u.id === line.unitId) ?? null;
    return [{ ...line, key: lineKey(line), medicine, unit, unitPrice: num(unit ? unit.selling_price : medicine.selling_price) }];
  });
}

/** Medicines asked for in a larger quantity than may be sold, all their lines counted together. */
export function shortMedicines(items: CartItem[]): Set<string> {
  const needed = new Map<string, number>();
  for (const i of items) needed.set(i.medicineId, (needed.get(i.medicineId) ?? 0) + i.quantity * num(i.unit?.conversion_factor ?? 1));
  return new Set(
    items.filter((i) => i.medicine.sellable_stock !== undefined && needed.get(i.medicineId)! > i.medicine.sellable_stock).map((i) => i.medicineId)
  );
}

/** Controlled medicines have their own, stricter form. */
export const needsPrescriptionCheck = (medicine: Medicine): boolean => medicine.requires_prescription && !medicine.is_controlled;
