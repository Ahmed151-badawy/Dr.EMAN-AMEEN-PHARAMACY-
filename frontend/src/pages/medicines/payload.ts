import { MedicineCreatePayload } from "../../services/api/medicines";
import { Medicine } from "../../types";
import {
  PackagingForm,
  buildPackageUnits,
  defaultPackagingForm,
  packagingFromUnits,
} from "../../utils/packaging";

export interface EditorStart {
  form: MedicineCreatePayload;
  pkg: PackagingForm;
}

export function newMedicine(): EditorStart {
  const example = defaultPackagingForm();
  // Prices start empty: an example price is too easy to save by accident
  const pkg: PackagingForm = {
    ...example,
    stripSellingPrice: 0,
    stripCostPrice: 0,
    boxSellingPrice: 0,
    boxCostPrice: 0,
    units: example.units.map((u) => ({ ...u, sellingPrice: 0, costPrice: 0 })),
  };
  return {
    pkg,
    form: {
      name: "",
      name_ar: "",
      generic_name: "",
      barcode: "",
      sku: "",
      product_type: "medicine",
      category_id: "",
      subcategory_id: "",
      manufacturer: "",
      category: "",
      dosage: "",
      form: "",
      drug_family_id: "",
      dosage_form_id: "",
      strength: "",
      base_unit_name: "Unit",
      selling_price: 0,
      purchase_price: 0,
      minimum_stock: 10,
      requires_prescription: false,
      is_controlled: false,
      controlled_schedule: "",
      active_ingredients: [],
    },
  };
}

export function fromMedicine(med: Medicine): EditorStart {
  const pkg = packagingFromUnits(
    med.package_units,
    med.dosage_form?.subtype || med.dosage_form?.name_en || med.form
  ).form;
  const stripPriced = med.product_type !== "general" && pkg.template === "box_strip_unit";
  const saved = Boolean(med.package_units?.length);
  // The form starts with example strip prices; they must not pass for this product's own
  if (!stripPriced) pkg.stripSellingPrice = pkg.stripCostPrice = 0;
  const mainPrice = (strip: number, box: number, catalogue: number) => (!saved ? catalogue : stripPriced ? strip : box);

  return {
    pkg,
    form: {
      name: med.name,
      name_ar: med.name_ar || "",
      generic_name: med.generic_name || "",
      barcode: med.barcode || "",
      sku: med.sku || "",
      product_type: med.product_type || "medicine",
      category_id: med.category_id || "",
      subcategory_id: med.subcategory_id || "",
      manufacturer: med.manufacturer || "",
      category: med.category || "",
      dosage: med.dosage || "",
      form: med.form || "",
      drug_family_id: med.drug_family_id || "",
      dosage_form_id: med.dosage_form_id || "",
      strength: med.strength || "",
      base_unit_name: med.base_unit_name || "Unit",
      selling_price: mainPrice(pkg.stripSellingPrice, pkg.boxSellingPrice, Number(med.selling_price)),
      purchase_price: mainPrice(pkg.stripCostPrice, pkg.boxCostPrice, Number(med.purchase_price || 0)),
      minimum_stock: med.minimum_stock,
      requires_prescription: med.requires_prescription,
      is_controlled: !!med.is_controlled,
      controlled_schedule: med.controlled_schedule || "",
      active_ingredients: (med.active_ingredients || []).map((ai) => ({
        active_ingredient_id: ai.active_ingredient_id,
        strength_value: ai.strength_value ? Number(ai.strength_value) : null,
        strength_unit: ai.strength_unit || "mg",
        display_strength: ai.display_strength || "",
      })),
    },
  };
}

/** What the server receives. The units and prices always come from the packaging tab. */
export function buildMedicinePayload(form: MedicineCreatePayload, pkg: PackagingForm): MedicineCreatePayload {
  const units = buildPackageUnits(pkg);
  const baseUnit = units.find((u) => u.is_base_unit) || units[units.length - 1];
  const stripUnit = units.find((u) => u.unit_name_en.toLowerCase() === "strip");
  const boxUnit = units.find((u) => u.unit_name_en.toLowerCase() === "box");

  // The catalogue price is the strip for three-level medicines and the box for everything else
  const pricedByStrip = form.product_type !== "general" && pkg.template === "box_strip_unit";
  const sellingPrice =
    pricedByStrip && stripUnit
      ? Number(stripUnit.selling_price)
      : Number(boxUnit?.selling_price || baseUnit.selling_price);
  const costPrice =
    pricedByStrip && stripUnit
      ? Number(stripUnit.purchase_price || 0)
      : Number(boxUnit?.purchase_price || baseUnit.purchase_price || 0);

  return {
    ...form,
    drug_family_id: form.drug_family_id || undefined,
    dosage_form_id: form.dosage_form_id || undefined,
    category_id: form.category_id || undefined,
    subcategory_id: form.subcategory_id || undefined,
    sku: form.sku || undefined,
    barcode: form.barcode || undefined,
    manufacturer: form.manufacturer || undefined,
    category: form.category || undefined,
    dosage: form.dosage || undefined,
    form: form.form || undefined,
    strength: form.strength || undefined,
    controlled_schedule: form.is_controlled ? form.controlled_schedule || undefined : undefined,
    base_unit_name: baseUnit.unit_name_en,
    selling_price: sellingPrice,
    purchase_price: costPrice,
    package_units: units,
  };
}
