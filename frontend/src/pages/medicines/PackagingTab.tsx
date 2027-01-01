import React from "react";
import { Boxes, Layers, Package, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import { HierarchyTemplate } from "../../utils/packaging";
import { HierarchyPreview } from "./HierarchyPreview";
import { UnitCard } from "./UnitCard";
import {
  isStripPriced,
  regenerateUnits,
  withStripsPerBox,
  withUnitsPerBox,
  withUnitsPerStrip,
} from "./packagingPricing";
import { MedicineEditor } from "./useMedicineEditor";

const TEMPLATES: HierarchyTemplate[] = ["box_strip_unit", "box_unit", "single_unit"];

const Levels: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t } = useI18n();
  const { form, pkg, setPkg } = editor;
  const mainUnit = t(isStripPriced(form, pkg) ? "medicines.pack.strip" : "medicines.pack.box");

  const count = (label: string, value: number, apply: (n: number) => typeof pkg) => (
    <Field label={t(label)} required>
      <input
        type="number"
        min="1"
        step="1"
        value={value}
        onChange={(e) => setPkg(apply(parseInt(e.target.value, 10) || 1))}
      />
    </Field>
  );

  return (
    <section className="card-flat stack">
      <h3 className="med-section-title"><Layers size={18} />{t("medicines.pack.levels")}</h3>
      <Field label={t("medicines.pack.pattern")}>
        <select value={pkg.template} onChange={(e) => editor.changePattern({ template: e.target.value as HierarchyTemplate })}>
          {TEMPLATES.map((x) => <option key={x} value={x}>{t(`medicines.pack.patterns.${x}`)}</option>)}
        </select>
      </Field>
      <div className="grid-2">
        {pkg.template === "box_strip_unit" && (
          <>
            {count("medicines.pack.stripsPerBox", pkg.stripsPerBox, (n) => withStripsPerBox(pkg, form, n))}
            {count("medicines.pack.unitsPerStrip", pkg.unitsPerStrip, (n) => withUnitsPerStrip(pkg, form, n))}
          </>
        )}
        {pkg.template === "box_unit" &&
          count("medicines.pack.unitsPerBox", pkg.unitsPerBox, (n) => withUnitsPerBox(pkg, form, n))}
        <Field label={t("medicines.pack.sellingOf", { unit: mainUnit })} required>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.selling_price || ""}
            onChange={(e) => editor.setSellingPrice(parseFloat(e.target.value) || 0)}
          />
        </Field>
        <Field label={t("medicines.pack.costOf", { unit: mainUnit })}>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.purchase_price || ""}
            onChange={(e) => editor.setCostPrice(parseFloat(e.target.value) || 0)}
          />
        </Field>
      </div>
      <div className="row row-end">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setPkg(regenerateUnits(pkg, form))}
          leftIcon={<RotateCcw size={15} />}
        >
          {t("medicines.pack.recalculate")}
        </Button>
      </div>
    </section>
  );
};

const LegacyUnits: React.FC<{ editor: MedicineEditor }> = ({ editor: { pkg, setPkg } }) => {
  const { t, direction } = useI18n();
  if (!pkg.extraUnits?.length) return null;
  return (
    <section className="card-flat stack-sm">
      <h3 className="med-section-title">{t("medicines.pack.legacyUnits")}</h3>
      {pkg.extraUnits.map((u, i) => (
        <div key={u.id || i} className="row">
          <span className="strong">{direction === "rtl" ? u.unit_name_ar : u.unit_name_en}</span>
          <span className="muted grow">x{Number(u.conversion_factor)} · {money(u.selling_price)} {t("common.egp")}</span>
          <button
            type="button"
            className="icon-button text-danger"
            aria-label={t("common.delete")}
            onClick={() => setPkg({ ...pkg, extraUnits: pkg.extraUnits.filter((_, at) => at !== i) })}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </section>
  );
};

export const PackagingTab: React.FC<{ editor: MedicineEditor }> = ({ editor }) => {
  const { t } = useI18n();
  return (
    <div className="stack">
      <div className="notice">
        <Boxes size={22} className="med-no-shrink" aria-hidden />
        <div><strong>{t("medicines.pack.introTitle")}</strong> {t("medicines.pack.intro")}</div>
      </div>
      <Levels editor={editor} />
      <HierarchyPreview pkg={editor.pkg} form={editor.form} />
      <section className="stack-sm">
        <h3 className="med-section-title"><Package size={18} />{t("medicines.pack.units")}</h3>
        {editor.pkg.units.map((unit, i) => (
          <UnitCard key={`${unit.unitType}_${i}`} editor={editor} unit={unit} index={i} />
        ))}
      </section>
      <LegacyUnits editor={editor} />
    </div>
  );
};
