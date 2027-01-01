import React from "react";
import { Boxes, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import { PharmaFields } from "./PharmaFields";
import { SCHEDULES, ingredientName } from "./names";
import { useMasterData } from "./useMasterData";
import { MedicineEditor } from "./useMedicineEditor";

const IngredientRows: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t } = useI18n();
  const { ingredients } = useMasterData();
  const { rows, medicine, patchIngredient } = editor;

  // The server lists the first 100 ingredients only: keep the product's own ones selectable
  const own = (medicine?.active_ingredients ?? []).flatMap((i) => (i.active_ingredient ? [i.active_ingredient] : []));
  const options = [...ingredients, ...own.filter((o) => !ingredients.some((i) => i.id === o.id))];

  return (
    <section className="stack-sm">
      <div className="row row-between row-wrap">
        <h3 className="med-section-title">{t("medicines.activeIngredients")}</h3>
        <Button type="button" size="sm" variant="outline" onClick={editor.addIngredient} leftIcon={<Plus size={14} />}>
          {t("medicines.addIngredient")}
        </Button>
      </div>
      {rows.length === 0 && <div className="empty med-dashed">{t("medicines.noIngredients")}</div>}
      {rows.map((row, i) => (
        <div key={i} className="med-ingredient-row">
          <select
            className="control"
            aria-label={t("medicines.editor.ingredient")}
            value={row.active_ingredient_id}
            onChange={(e) => patchIngredient(i, { active_ingredient_id: e.target.value })}
          >
            {options.map((o) => <option key={o.id} value={o.id}>{ingredientName(o)}</option>)}
          </select>
          <input
            className="control"
            type="number"
            step="any"
            placeholder="500"
            aria-label={t("medicines.editor.amount")}
            value={row.strength_value ?? ""}
            onChange={(e) => patchIngredient(i, { strength_value: e.target.value === "" ? null : parseFloat(e.target.value) })}
          />
          <input
            className="control"
            placeholder="mg"
            aria-label={t("medicines.editor.amountUnit")}
            value={row.strength_unit || "mg"}
            onChange={(e) => patchIngredient(i, { strength_unit: e.target.value })}
          />
          <input
            className="control"
            placeholder={t("medicines.editor.shownAs")}
            aria-label={t("medicines.editor.shownAs")}
            value={row.display_strength || ""}
            onChange={(e) => patchIngredient(i, { display_strength: e.target.value })}
          />
          <button
            type="button"
            className="icon-button text-danger"
            aria-label={t("common.delete")}
            onClick={() => editor.removeIngredient(i)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </section>
  );
};

const ControlledBox: React.FC<{ editor: MedicineEditor }> = ({ editor: { form, patch } }) => {
  const { t } = useI18n();
  return (
    <section className={`med-box stack${form.is_controlled ? " med-box-danger" : ""}`}>
      <div className="row row-between row-wrap">
        <h3 className="med-section-title"><ShieldAlert size={18} />{t("medicines.controlledClassification")}</h3>
        <div className="row row-wrap">
          <label className="check">
            <input
              type="radio"
              name="is_controlled_radio"
              checked={!form.is_controlled}
              onChange={() => patch({ is_controlled: false, controlled_schedule: "" })}
            />
            {t("medicines.ordinaryMedicine")}
          </label>
          <label className="check text-danger strong">
            <input
              type="radio"
              name="is_controlled_radio"
              checked={!!form.is_controlled}
              onChange={() =>
                patch({
                  is_controlled: true,
                  controlled_schedule: form.controlled_schedule || "schedule_2",
                  requires_prescription: true,
                })
              }
            />
            {t("medicines.controlledMedicine")}
          </label>
        </div>
      </div>
      {form.is_controlled && (
        <Field label={t("medicines.controlledSchedule")} hint={t("medicines.editor.controlledHint")} required>
          <select
            value={form.controlled_schedule || "schedule_2"}
            onChange={(e) => patch({ controlled_schedule: e.target.value })}
          >
            {SCHEDULES.map((s) => <option key={s} value={s}>{t(`medicines.schedules.${s}`)}</option>)}
          </select>
        </Field>
      )}
    </section>
  );
};

export const ClassificationTab: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t } = useI18n();
  if (editor.form.product_type === "general") {
    return (
      <div className="empty med-empty med-dashed">
        <Boxes size={36} />
        <div className="strong">{t("medicines.editor.generalTitle")}</div>
        <p>{t("medicines.editor.generalText")}</p>
      </div>
    );
  }
  return (
    <div className="stack">
      <PharmaFields editor={editor} />
      <IngredientRows editor={editor} />
      <ControlledBox editor={editor} />
    </div>
  );
};
