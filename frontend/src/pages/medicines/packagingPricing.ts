import { MedicineCreatePayload } from "../../services/api/medicines";
import {
  HierarchyTemplate,
  PackagingForm,
  PackagingUnitConfig,
  generateHierarchyUnits,
  round2,
} from "../../utils/packaging";

/** The parts of the product form that prices depend on */
export type PricedForm = Pick<MedicineCreatePayload, "product_type" | "form" | "selling_price" | "purchase_price">;

const atLeast1 = (n: number) => Math.max(1, n);
const wholeAtLeast1 = (n: number) => Math.max(1, Math.floor(Number(n) || 1));

/** Three-level medicines are priced by the strip, everything else by the box. */
export const isStripPriced = (form: PricedForm, pkg: PackagingForm) =>
  form.product_type !== "general" && pkg.template === "box_strip_unit";

export const enteredPrices = (form: PricedForm, pkg: PackagingForm) => ({
  selling: Number(form.selling_price) || Number(pkg.boxSellingPrice) || 0,
  cost: Number(form.purchase_price) || Number(pkg.boxCostPrice) || 0,
});

/** The price typed for the main unit, as a strip price and a box price */
function stripAndBox(price: number, pkg: PackagingForm, stripPriced: boolean) {
  const strips = atLeast1(pkg.stripsPerBox);
  return stripPriced
    ? { strip: price, box: round2(price * strips) }
    : { strip: price > 0 ? round2(price / strips) : 0, box: price };
}

export function withSellingPrice(
  pkg: PackagingForm,
  form: PricedForm,
  price: number
): PackagingForm {
  const stripPriced = isStripPriced(form, pkg);
  const { strip, box } = stripAndBox(price, pkg, stripPriced);
  return {
    ...pkg,
    stripSellingPrice: strip,
    boxSellingPrice: box,
    units: generateHierarchyUnits(
      pkg.template, pkg.stripsPerBox, pkg.unitsPerStrip, pkg.unitsPerBox,
      box, pkg.boxCostPrice, pkg.units, form.form,
      stripPriced ? strip : undefined,
      stripPriced ? pkg.stripCostPrice : undefined
    ),
  };
}

export function withCostPrice(pkg: PackagingForm, form: PricedForm, cost: number): PackagingForm {
  const stripPriced = isStripPriced(form, pkg);
  const { strip, box } = stripAndBox(cost, pkg, stripPriced);
  return {
    ...pkg,
    stripCostPrice: strip,
    boxCostPrice: box,
    units: generateHierarchyUnits(
      pkg.template, pkg.stripsPerBox, pkg.unitsPerStrip, pkg.unitsPerBox,
      pkg.boxSellingPrice, box, pkg.units, form.form,
      stripPriced ? pkg.stripSellingPrice : undefined,
      stripPriced ? strip : undefined
    ),
  };
}

/** What was typed for the main unit, as the price of a whole box */
function boxPrices(form: PricedForm, pkg: PackagingForm) {
  const { selling, cost } = enteredPrices(form, pkg);
  const strips = isStripPriced(form, pkg) ? atLeast1(pkg.stripsPerBox) : 1;
  return { selling: round2(selling * strips), cost: round2(cost * strips) };
}

type MainPrices = Pick<PricedForm, "selling_price" | "purchase_price">;

/**
 * Change the pattern or the product type. The box keeps its price; the price fields of the form
 * follow, because they mean a strip for some products and a box for the others.
 */
export function withPattern(
  pkg: PackagingForm,
  form: PricedForm,
  change: { template?: HierarchyTemplate; product_type?: string }
): { pkg: PackagingForm; prices: MainPrices } {
  const box = boxPrices(form, pkg);
  const next = { ...pkg, template: change.template ?? pkg.template };
  const nextForm = { ...form, product_type: change.product_type ?? form.product_type };
  const stripPriced = isStripPriced(nextForm, next);
  const strips = atLeast1(pkg.stripsPerBox);
  const strip = { selling: round2(box.selling / strips), cost: round2(box.cost / strips) };
  const main = stripPriced ? strip : box;
  return {
    pkg: {
      ...next,
      stripSellingPrice: strip.selling,
      stripCostPrice: strip.cost,
      boxSellingPrice: box.selling,
      boxCostPrice: box.cost,
      units: generateHierarchyUnits(
        next.template, pkg.stripsPerBox, pkg.unitsPerStrip, pkg.unitsPerBox, box.selling, box.cost, pkg.units, form.form,
        stripPriced ? strip.selling : undefined,
        stripPriced ? strip.cost : undefined
      ),
    },
    prices: { selling_price: main.selling, purchase_price: main.cost },
  };
}

/** Strip and box prices when the box holds `strips` strips */
function pricesForStrips(pkg: PackagingForm, form: PricedForm, strips: number) {
  const entered = enteredPrices(form, pkg);
  if (isStripPriced(form, pkg)) {
    const stripSell = Number(form.selling_price);
    const stripCost = Number(form.purchase_price);
    return { stripSell, stripCost, boxSell: round2(stripSell * strips), boxCost: round2(stripCost * strips) };
  }
  return {
    stripSell: round2(entered.selling / strips),
    stripCost: round2(entered.cost / strips),
    boxSell: entered.selling,
    boxCost: entered.cost,
  };
}

export function withStripsPerBox(pkg: PackagingForm, form: PricedForm, strips: number): PackagingForm {
  const stripPriced = isStripPriced(form, pkg);
  const p = pricesForStrips(pkg, form, strips);
  return {
    ...pkg,
    stripsPerBox: strips,
    boxSellingPrice: p.boxSell,
    boxCostPrice: p.boxCost,
    stripSellingPrice: p.stripSell,
    stripCostPrice: p.stripCost,
    units: generateHierarchyUnits(
      pkg.template, strips, pkg.unitsPerStrip, pkg.unitsPerBox,
      p.boxSell, p.boxCost, pkg.units, form.form,
      stripPriced ? p.stripSell : undefined,
      stripPriced ? p.stripCost : undefined
    ),
  };
}

export function withUnitsPerStrip(pkg: PackagingForm, form: PricedForm, unitsPerStrip: number): PackagingForm {
  const stripPriced = isStripPriced(form, pkg);
  const p = pricesForStrips(pkg, form, atLeast1(pkg.stripsPerBox));
  return {
    ...pkg,
    unitsPerStrip,
    units: generateHierarchyUnits(
      pkg.template, pkg.stripsPerBox, unitsPerStrip, pkg.unitsPerBox,
      p.boxSell, p.boxCost, pkg.units, form.form,
      stripPriced ? p.stripSell : undefined,
      stripPriced ? p.stripCost : undefined
    ),
  };
}

export function withUnitsPerBox(pkg: PackagingForm, form: PricedForm, unitsPerBox: number): PackagingForm {
  const { selling, cost } = enteredPrices(form, pkg);
  return {
    ...pkg,
    unitsPerBox,
    units: generateHierarchyUnits(
      pkg.template, pkg.stripsPerBox, pkg.unitsPerStrip, unitsPerBox, selling, cost, pkg.units, form.form
    ),
  };
}

/** Forget every manual price and calculate them again. Barcodes and selling choices stay. */
export function regenerateUnits(pkg: PackagingForm, form: PricedForm): PackagingForm {
  const stripPriced = isStripPriced(form, pkg);
  const entered = enteredPrices(form, pkg);
  const box = boxPrices(form, pkg);
  const fresh = generateHierarchyUnits(
    pkg.template, pkg.stripsPerBox, pkg.unitsPerStrip, pkg.unitsPerBox, box.selling, box.cost, undefined, form.form,
    stripPriced ? entered.selling : undefined,
    stripPriced ? entered.cost : undefined
  );
  return {
    ...pkg,
    units: fresh.map((unit) => {
      const old = pkg.units.find((u) => u.unitType === unit.unitType);
      return old
        ? { ...unit, barcode: old.barcode, allowSelling: old.allowSelling, isDefaultDispense: old.isDefaultDispense }
        : unit;
    }),
  };
}

export const patchUnit = (pkg: PackagingForm, index: number, patch: Partial<PackagingUnitConfig>): PackagingForm => ({
  ...pkg,
  units: pkg.units.map((u, i) => (i === index ? { ...u, ...patch } : u)),
});

export const withDefaultDispense = (pkg: PackagingForm, index: number): PackagingForm => ({
  ...pkg,
  units: pkg.units.map((u, i) => ({ ...u, isDefaultDispense: i === index })),
});

/** The price "Reset" puts back on a unit */
export function suggestedPrices(pkg: PackagingForm, form: PricedForm, unit: PackagingUnitConfig) {
  const strips = wholeAtLeast1(pkg.stripsPerBox);
  const box = boxPrices(form, pkg);
  let parts = 1;
  if (unit.unitType === "strip") parts = strips;
  else if (unit.unitType === "unit" && pkg.template === "box_strip_unit") parts = strips * wholeAtLeast1(pkg.unitsPerStrip);
  else if (unit.unitType === "unit" && pkg.template === "box_unit") parts = wholeAtLeast1(pkg.unitsPerBox);
  return { selling: round2(box.selling / parts), cost: round2(box.cost / parts) };
}

/** Prices of the strip / box / unit cards in the preview */
export function previewPrices(pkg: PackagingForm, form: PricedForm) {
  const strips = wholeAtLeast1(pkg.stripsPerBox);
  const unitsPerBox = wholeAtLeast1(pkg.unitsPerBox);
  const { selling } = enteredPrices(form, pkg);
  const saved = (type: PackagingUnitConfig["unitType"]) => pkg.units.find((u) => u.unitType === type)?.sellingPrice;

  if (pkg.template === "box_strip_unit") {
    return {
      strip: saved("strip") || pkg.stripSellingPrice ||
        (isStripPriced(form, pkg) ? Number(form.selling_price) : round2(selling / strips)),
      box: saved("box") || pkg.boxSellingPrice || selling,
      unit: saved("unit") || round2((pkg.stripSellingPrice || selling / strips) / wholeAtLeast1(pkg.unitsPerStrip)),
      strips,
      unitsPerBox,
    };
  }
  if (pkg.template === "box_unit") {
    return {
      strip: 0,
      box: saved("box") || selling,
      unit: saved("unit") ?? round2(selling / unitsPerBox),
      strips,
      unitsPerBox,
    };
  }
  return { strip: 0, box: selling, unit: selling, strips, unitsPerBox };
}
