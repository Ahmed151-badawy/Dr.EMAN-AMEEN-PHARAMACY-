import { PackageUnit } from "./types";

/** "2" boxes of 30 and "5" tablets is 65 base units; null when nothing was typed or a figure is not whole. */
export function toBaseUnits(typed: Record<string, string>, units: PackageUnit[]): number | null {
  let total = 0;
  let any = false;
  for (const unit of units) {
    const text = (typed[unit.id] ?? "").trim();
    if (!text) continue;
    if (!/^\d+$/.test(text)) return null;
    any = true;
    total += Number(text) * Number(unit.conversion_factor);
  }
  return any ? total : null;
}
