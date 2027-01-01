import React from "react";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import { bothNames } from "./names";
import { useMasterData } from "./useMasterData";
import { MedicineEditor } from "./useMedicineEditor";

/** Family, strength and dosage form: the same four fields on the first two tabs */
export const PharmaFields: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t, direction } = useI18n();
  const isArabic = direction === "rtl";
  const { families, dosageForms, dosageCategories } = useMasterData();
  const { form, patch, dosageCategory } = editor;
  const offered = dosageCategory ? dosageForms.filter((df) => df.category === dosageCategory) : dosageForms;

  return (
    <div className="grid-2">
      <Field label={t("medicines.drugFamily")}>
        <select value={form.drug_family_id || ""} onChange={(e) => patch({ drug_family_id: e.target.value || undefined })}>
          <option value="">{t("medicines.allDrugFamilies")}</option>
          {families.map((f) => <option key={f.id} value={f.id}>{bothNames(f, isArabic)}</option>)}
        </select>
      </Field>
      <Field label={t("medicines.strength")}>
        <input value={form.strength || ""} onChange={(e) => patch({ strength: e.target.value })} placeholder="500 mg, 875/125 mg" />
      </Field>
      <Field label={t("medicines.dosageCategory")}>
        <select value={dosageCategory} onChange={(e) => editor.chooseDosageCategory(e.target.value)}>
          <option value="">{t("medicines.editor.allDosageCategories")}</option>
          {dosageCategories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <Field label={`${t("medicines.dosageSubtype")} / ${t("medicines.dosageForm")}`}>
        <select value={form.dosage_form_id || ""} onChange={(e) => editor.chooseDosageForm(e.target.value || undefined)}>
          <option value="">{t("medicines.allDosageForms")}</option>
          {offered.map((df) => (
            <option key={df.id} value={df.id}>{bothNames(df, isArabic)}{df.subtype ? ` [${df.subtype}]` : ""}</option>
          ))}
        </select>
      </Field>
    </div>
  );
};
