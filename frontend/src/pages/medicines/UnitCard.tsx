import React, { ReactNode } from "react";
import { Badge } from "../../components/ui/Badge";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import {
  PREDEFINED_UNITS,
  PackagingUnitConfig,
  PredefinedUnitKey,
  getContextualUnitDisplay,
} from "../../utils/packaging";
import { patchUnit, suggestedPrices, withDefaultDispense } from "./packagingPricing";
import { MedicineEditor } from "./useMedicineEditor";

interface UnitCardProps {
  editor: MedicineEditor;
  unit: PackagingUnitConfig;
  index: number;
}

const UNIT_TYPES = Object.keys(PREDEFINED_UNITS) as PredefinedUnitKey[];
const differs = (price: number, suggested: number) => Math.abs(price - suggested) > 0.01;

export const UnitCard: React.FC<UnitCardProps> = ({ editor, unit, index }) => {
  const { t, direction } = useI18n();
  const { form, pkg, setPkg } = editor;
  const suggested = suggestedPrices(pkg, form, unit);
  const patch = (part: Partial<PackagingUnitConfig>) => setPkg(patchUnit(pkg, index, part));

  const hint = (isCustom: boolean, reset: () => void): ReactNode =>
    isCustom ? (
      <span className="med-custom">
        {t("medicines.pack.custom")}{" "}
        <button type="button" className="med-link" title={t("medicines.resetToAuto")} onClick={reset}>
          {t("medicines.pack.reset")}
        </button>
      </span>
    ) : (
      <span className="text-success">{t("medicines.pack.suggested")}</span>
    );

  return (
    <div className={`card-flat stack${unit.isBaseUnit ? " med-unit-base" : ""}`}>
      <div className="row row-between row-wrap">
        <div className="row row-wrap">
          <select
            className="control med-unit-type"
            aria-label={t("medicines.unitSelectorLabel")}
            value={unit.unitType}
            onChange={(e) => {
              const unitType = e.target.value as PredefinedUnitKey;
              const { nameEn, nameAr } = PREDEFINED_UNITS[unitType];
              patch({ unitType, unitNameEn: nameEn, unitNameAr: nameAr });
            }}
          >
            {UNIT_TYPES.map((key) => (
              <option key={key} value={key}>{getContextualUnitDisplay(key, form.form, direction === "rtl")}</option>
            ))}
          </select>
          <Badge variant={unit.isBaseUnit ? "success" : "neutral"}>
            {unit.isBaseUnit
              ? t("medicines.pack.baseUnit")
              : t("medicines.pack.factor", { factor: unit.conversionFactor })}
          </Badge>
          {unit.isDefaultDispense && <Badge variant="info">{t("medicines.isDefaultDispense")}</Badge>}
        </div>
        <div className="row row-wrap">
          <label className="check">
            <input
              type="checkbox"
              checked={unit.allowSelling}
              onChange={(e) =>
                patch({ allowSelling: e.target.checked, isDefaultDispense: e.target.checked && unit.isDefaultDispense })
              }
            />
            {t("medicines.pack.allowSelling")}
          </label>
          {unit.allowSelling && (
            <label className="check">
              <input
                type="radio"
                name="default_dispense_unit_radio"
                checked={unit.isDefaultDispense}
                onChange={() => setPkg(withDefaultDispense(pkg, index))}
              />
              {t("medicines.pack.defaultAtTill")}
            </label>
          )}
        </div>
      </div>

      <div className="med-unit-prices">
        <Field
          label={`${t("medicines.sellingPrice")} (${t("common.egp")})`}
          required
          hint={hint(unit.isCustomSellingPrice, () =>
            patch({ sellingPrice: suggested.selling, isCustomSellingPrice: false })
          )}
        >
          <input
            type="number"
            step="0.01"
            min="0"
            value={unit.sellingPrice}
            onChange={(e) => {
              const price = parseFloat(e.target.value) || 0;
              patch({ sellingPrice: price, isCustomSellingPrice: differs(price, suggested.selling) });
            }}
          />
        </Field>
        <Field
          label={`${t("medicines.costPrice")} (${t("common.egp")})`}
          hint={hint(unit.isCustomCostPrice, () => patch({ costPrice: suggested.cost, isCustomCostPrice: false }))}
        >
          <input
            type="number"
            step="0.01"
            min="0"
            value={unit.costPrice}
            onChange={(e) => {
              const cost = parseFloat(e.target.value) || 0;
              patch({ costPrice: cost, isCustomCostPrice: differs(cost, suggested.cost) });
            }}
          />
        </Field>
        <Field label={t("medicines.pack.barcode")} hint={t("medicines.pack.optional")}>
          <input value={unit.barcode} onChange={(e) => patch({ barcode: e.target.value })} placeholder="622300123456" />
        </Field>
      </div>
    </div>
  );
};
