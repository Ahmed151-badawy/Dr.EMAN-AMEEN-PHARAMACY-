import React, { ReactNode } from "react";
import { RotateCcw, Search } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Input } from "../../components/ui/Input";
import { useI18n } from "../../i18n/i18nContext";
import { SCHEDULES, ingredientName, localName } from "./names";
import { useMasterData } from "./useMasterData";
import { ListFilters, MedicineList } from "./useMedicineList";

export const MedicineFilters: React.FC<{ list: MedicineList }> = ({ list }) => {
  const { t, direction } = useI18n();
  const isArabic = direction === "rtl";
  const { families, dosageForms, ingredients, categories } = useMasterData();
  const { filters } = list;
  const isPharma = filters.productType !== "general";

  const select = (key: keyof ListFilters, label: string, options: ReactNode) => (
    <Field label={t(label)}>
      <select value={filters[key]} onChange={(e) => list.setFilter(key, e.target.value)}>
        {options}
      </select>
    </Field>
  );

  return (
    <div className="med-toolbar stack">
      <div className="row row-wrap">
        <div className="grow med-search">
          <Input
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder={t("medicines.list.search")}
            aria-label={t("medicines.list.search")}
            leftIcon={<Search size={18} />}
          />
        </div>
        {list.isFiltered && (
          <Button variant="ghost" onClick={list.reset} leftIcon={<RotateCcw size={15} />}>
            {t("medicines.resetFilters")}
          </Button>
        )}
      </div>

      <div className="med-filters">
        {select("productType", "medicines.productType", <>
          <option value="all">{t("medicines.allProductTypes")}</option>
          <option value="medicine">{t("medicines.typeMedicine")}</option>
          <option value="general">{t("medicines.typeGeneral")}</option>
        </>)}
        {select("categoryId", "medicines.productCategory", <>
          <option value="">{t("medicines.allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{localName(c, isArabic)}</option>)}
        </>)}
        {filters.categoryId && select("subcategoryId", "medicines.productSubcategory", <>
          <option value="">{t("medicines.allSubcategories")}</option>
          {categories.find((c) => c.id === filters.categoryId)?.subcategories?.map((s) => (
            <option key={s.id} value={s.id}>{localName(s, isArabic)}</option>
          ))}
        </>)}
        {isPharma && select("familyId", "medicines.drugFamily", <>
          <option value="">{t("medicines.allDrugFamilies")}</option>
          {families.map((f) => <option key={f.id} value={f.id}>{localName(f, isArabic)}</option>)}
        </>)}
        {isPharma && select("dosageFormId", "medicines.dosageForm", <>
          <option value="">{t("medicines.allDosageForms")}</option>
          {dosageForms.map((d) => (
            <option key={d.id} value={d.id}>{localName(d, isArabic)}{d.subtype ? ` (${d.subtype})` : ""}</option>
          ))}
        </>)}
        {isPharma && select("ingredientId", "medicines.activeIngredients", <>
          <option value="">{t("medicines.allIngredients")}</option>
          {ingredients.map((i) => <option key={i.id} value={i.id}>{ingredientName(i)}</option>)}
        </>)}
        {select("stock", "medicines.stockStatus", <>
          <option value="all">{t("medicines.allStock")}</option>
          <option value="in_stock">{t("medicines.inStockOnly")}</option>
          <option value="low_stock">{t("medicines.lowStockOnly")}</option>
          <option value="out_of_stock">{t("medicines.outOfStockOnly")}</option>
        </>)}
        {isPharma && select("prescription", "medicines.filterPrescription", <>
          <option value="all">{t("medicines.allPrescriptions")}</option>
          <option value="rx">{t("medicines.rxRequired")}</option>
          <option value="otc">{t("medicines.otc")}</option>
        </>)}
        {select("controlled", "medicines.classificationFilter", <>
          <option value="all">{t("medicines.allClassifications")}</option>
          <option value="ordinary">{t("medicines.ordinaryOnly")}</option>
          <option value="controlled">{t("medicines.controlledOnly")}</option>
        </>)}
        {filters.controlled === "controlled" && select("schedule", "medicines.scheduleFilter", <>
          <option value="">{t("medicines.allSchedules")}</option>
          {SCHEDULES.map((s) => <option key={s} value={s}>{t(`medicines.schedules.${s}`)}</option>)}
        </>)}
      </div>
    </div>
  );
};
