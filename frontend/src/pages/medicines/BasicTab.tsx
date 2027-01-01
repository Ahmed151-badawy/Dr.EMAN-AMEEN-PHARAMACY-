import React from "react";
import { FlaskConical, Layers, Pill, ShoppingBag, Tag } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import { PharmaFields } from "./PharmaFields";
import { localName } from "./names";
import { isStripPriced } from "./packagingPricing";
import { useMasterData } from "./useMasterData";
import { MedicineEditor } from "./useMedicineEditor";

const ProductType: React.FC<{ editor: MedicineEditor }> = ({ editor: { form, patch, changePattern } }) => {
  const { t } = useI18n();
  const isGeneral = form.product_type === "general";
  return (
    <fieldset className="med-box stack-sm">
      <legend className="field-label">{t("medicines.productType")} *</legend>
      <div className="row row-wrap">
        <label className="check">
          <input type="radio" name="product_type" checked={!isGeneral} onChange={() => changePattern({ product_type: "medicine" })} />
          <Pill size={16} aria-hidden />
          {t("medicines.typeMedicine")}
        </label>
        <label className="check">
          <input
            type="radio"
            name="product_type"
            checked={isGeneral}
            onChange={() => {
              changePattern({ product_type: "general" });
              patch({
                requires_prescription: false,
                is_controlled: false,
                controlled_schedule: "",
                drug_family_id: undefined,
                dosage_form_id: undefined,
                strength: "",
                active_ingredients: [],
              });
            }}
          />
          <ShoppingBag size={16} aria-hidden />
          {t("medicines.typeGeneral")}
        </label>
      </div>
    </fieldset>
  );
};

const GeneralFields: React.FC<{ editor: MedicineEditor }> = ({ editor: { form, patch } }) => {
  const { t, direction } = useI18n();
  const isArabic = direction === "rtl";
  const { categories } = useMasterData();
  const subcategories = categories.find((c) => c.id === form.category_id)?.subcategories ?? [];
  return (
    <div className="grid">
      <Field label={t("medicines.productCategory")}>
        <select
          value={form.category_id || ""}
          onChange={(e) => patch({ category_id: e.target.value || undefined, subcategory_id: undefined })}
        >
          <option value="">{t("medicines.allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{localName(c, isArabic)}</option>)}
        </select>
      </Field>
      <Field label={t("medicines.productSubcategory")}>
        <select
          value={form.subcategory_id || ""}
          onChange={(e) => patch({ subcategory_id: e.target.value || undefined })}
          disabled={!form.category_id}
        >
          <option value="">{t("medicines.allSubcategories")}</option>
          {subcategories.map((s) => <option key={s.id} value={s.id}>{localName(s, isArabic)}</option>)}
        </select>
      </Field>
      <Field label={t("medicines.sku")}>
        <input value={form.sku || ""} onChange={(e) => patch({ sku: e.target.value })} placeholder="SK-1002" />
      </Field>
    </div>
  );
};

const PharmaBox: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t } = useI18n();
  const { form, patch, rows } = editor;
  return (
    <div className="med-box stack">
      <div className="row row-between row-wrap">
        <h3 className="med-section-title"><Layers size={16} />{t("medicines.editor.pharmaTitle")}</h3>
        <div className="row row-wrap">
          <label className="check">
            <input
              type="radio"
              name="basic_rx_selector"
              checked={!form.requires_prescription}
              onChange={() => patch({ requires_prescription: false })}
            />
            {t("medicines.otc")}
          </label>
          <label className="check">
            <input
              type="radio"
              name="basic_rx_selector"
              checked={!!form.requires_prescription}
              onChange={() => patch({ requires_prescription: true })}
            />
            {t("medicines.rxRequired")}
          </label>
        </div>
      </div>
      <PharmaFields editor={editor} />
      <div className="row row-between row-wrap med-divided">
        <span className="row muted">
          <FlaskConical size={16} aria-hidden />
          {rows.length > 0 ? `${rows.length} ${t("medicines.activeIngredients")}` : t("medicines.noIngredients")}
        </span>
        <Button type="button" size="sm" variant="ghost" onClick={() => editor.setTab("classification")} leftIcon={<Tag size={14} />}>
          {t("medicines.editor.manageIngredients")}
        </Button>
      </div>
    </div>
  );
};

export const BasicTab: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t } = useI18n();
  const { form, patch, pkg } = editor;
  const isGeneral = form.product_type === "general";
  const mainUnit = t(isStripPriced(form, pkg) ? "medicines.editor.stripMain" : "medicines.editor.boxMain");

  return (
    <div className="stack">
      <ProductType editor={editor} />
      {isGeneral ? <GeneralFields editor={editor} /> : <PharmaBox editor={editor} />}

      <div className="grid-2">
        <Field label={t("medicines.nameEn")} required>
          <input value={form.name} onChange={(e) => patch({ name: e.target.value })} required />
        </Field>
        <Field label={t("medicines.nameAr")}>
          <input value={form.name_ar || ""} onChange={(e) => patch({ name_ar: e.target.value })} />
        </Field>
        <Field label={t("medicines.editor.genericName")}>
          <input value={form.generic_name || ""} onChange={(e) => patch({ generic_name: e.target.value })} />
        </Field>
        <Field label={t("medicines.manufacturer")}>
          <input value={form.manufacturer || ""} onChange={(e) => patch({ manufacturer: e.target.value })} />
        </Field>
        <Field label={t("medicines.barcode")}>
          <input value={form.barcode || ""} onChange={(e) => patch({ barcode: e.target.value })} />
        </Field>
        <Field label={t("medicines.category")}>
          <input value={form.category || ""} onChange={(e) => patch({ category: e.target.value })} />
        </Field>
        <Field label={`${t("medicines.sellingPrice")} – ${mainUnit} (${t("common.egp")})`} required>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.selling_price || ""}
            onChange={(e) => editor.setSellingPrice(parseFloat(e.target.value) || 0)}
            required
          />
        </Field>
        <Field label={`${t("medicines.costPrice")} – ${mainUnit} (${t("common.egp")})`} required>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.purchase_price || ""}
            onChange={(e) => editor.setCostPrice(parseFloat(e.target.value) || 0)}
            required
          />
        </Field>
        <Field label={t("medicines.minimumStock")}>
          <input
            type="number"
            min="0"
            value={form.minimum_stock ?? 10}
            onChange={(e) => patch({ minimum_stock: parseInt(e.target.value, 10) || 0 })}
          />
        </Field>
        {!isGeneral && (
          <label className="check med-check-end">
            <input
              type="checkbox"
              checked={!!form.requires_prescription}
              onChange={(e) => patch({ requires_prescription: e.target.checked })}
            />
            {t("medicines.rxRequired")}
          </label>
        )}
      </div>
    </div>
  );
};
