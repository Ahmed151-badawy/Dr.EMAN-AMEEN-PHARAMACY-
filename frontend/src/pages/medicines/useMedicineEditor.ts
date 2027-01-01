import { FormEvent, useState } from "react";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { ActiveIngredientInput, MedicineCreatePayload } from "../../services/api/medicines";
import { Medicine } from "../../types";
import { HierarchyTemplate, validatePackaging } from "../../utils/packaging";
import { buildMedicinePayload, fromMedicine, newMedicine } from "./payload";
import { withCostPrice, withPattern, withSellingPrice } from "./packagingPricing";
import { useMasterData } from "./useMasterData";
import { useSaveMedicine } from "./useStockActions";

export type EditorTab = "basic" | "classification" | "packaging";

export function useMedicineEditor(medicine: Medicine | null, onClose: () => void) {
  const { t, direction } = useI18n();
  const { error } = useToast();
  const { dosageForms, ingredients } = useMasterData();
  const save = useSaveMedicine(medicine?.id, onClose);

  const [start] = useState(() => (medicine ? fromMedicine(medicine) : newMedicine()));
  const [form, setForm] = useState(start.form);
  const [pkg, setPkg] = useState(start.pkg);
  const [tab, setTab] = useState<EditorTab>("basic");
  const [dosageCategory, setDosageCategory] = useState(
    () => dosageForms.find((df) => df.id === medicine?.dosage_form_id)?.category || medicine?.dosage_form?.category || ""
  );

  const patch = (part: Partial<MedicineCreatePayload>) => setForm((prev) => ({ ...prev, ...part }));

  const chooseDosageCategory = (category: string) => {
    setDosageCategory(category);
    const current = dosageForms.find((df) => df.id === form.dosage_form_id);
    if (category && current && current.category !== category) patch({ dosage_form_id: undefined });
  };

  const chooseDosageForm = (id: string | undefined) => {
    const chosen = dosageForms.find((df) => df.id === id);
    patch({ dosage_form_id: id, form: chosen?.subtype || chosen?.name_en || form.form });
    if (chosen?.category && !dosageCategory) setDosageCategory(chosen.category);
  };

  const setSellingPrice = (price: number) => {
    patch({ selling_price: price });
    setPkg((prev) => withSellingPrice(prev, form, price));
  };

  const setCostPrice = (cost: number) => {
    patch({ purchase_price: cost });
    setPkg((prev) => withCostPrice(prev, form, cost));
  };

  const changePattern = (change: { template?: HierarchyTemplate; product_type?: string }) => {
    const next = withPattern(pkg, form, change);
    setPkg(next.pkg);
    patch({ ...next.prices, ...(change.product_type ? { product_type: change.product_type } : {}) });
  };

  const rows = form.active_ingredients || [];
  const addIngredient = () =>
    patch({
      active_ingredients: [
        ...rows,
        { active_ingredient_id: ingredients[0]?.id || "", strength_value: null, strength_unit: "mg", display_strength: "" },
      ],
    });
  const patchIngredient = (index: number, part: Partial<ActiveIngredientInput>) =>
    patch({ active_ingredients: rows.map((row, i) => (i === index ? { ...row, ...part } : row)) });
  const removeIngredient = (index: number) => patch({ active_ingredients: rows.filter((_, i) => i !== index) });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.selling_price) {
      error(t("medicines.editor.priceMissing"));
      setTab("packaging");
      return;
    }
    const problem = validatePackaging(pkg, direction === "rtl");
    if (problem) {
      error(problem);
      setTab("packaging");
      return;
    }
    if (form.is_controlled && !form.controlled_schedule) {
      error(t("medicines.editor.scheduleMissing"));
      setTab("classification");
      return;
    }
    save.mutate(buildMedicinePayload(form, pkg));
  };

  return {
    medicine, form, patch, pkg, setPkg, tab, setTab,
    dosageCategory, chooseDosageCategory, chooseDosageForm,
    setSellingPrice, setCostPrice, changePattern,
    rows, addIngredient, patchIngredient, removeIngredient,
    submit, isSaving: save.isPending,
  };
}

export type MedicineEditor = ReturnType<typeof useMedicineEditor>;
