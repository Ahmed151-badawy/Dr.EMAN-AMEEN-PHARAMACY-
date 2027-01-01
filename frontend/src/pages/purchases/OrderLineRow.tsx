import React from "react";
import { Trash2 } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { MedicineSearchSelect } from "../../components/common/MedicineSearchSelect";
import { Field } from "../../components/ui/Field";
import { getUnitOptionLabel } from "../../utils/packaging";
import { Amount } from "../financial/shared/Amount";
import { OrderLine, baseQuantity, buyingUnits, lineTotal, lineUnit, withMedicine, withUnit } from "./order";

interface OrderLineRowProps {
  line: OrderLine;
  onChange: (line: OrderLine) => void;
  /** Missing when this is the only line */
  onRemove?: () => void;
}

export const OrderLineRow: React.FC<OrderLineRowProps> = ({ line, onChange, onRemove }) => {
  const { t, language } = useI18n();
  const arabic = language === "ar";
  const units = buyingUnits(line.medicine);
  const base = units.find((u) => u.is_base_unit);
  const baseName = (base && (arabic ? base.unit_name_ar : base.unit_name_en)) || line.medicine?.base_unit_name || t("common.units");
  const factor = Number(lineUnit(line)?.conversion_factor ?? 1);
  const count = baseQuantity(line);

  return (
    <div className="pur-line">
      <div className="pur-line-medicine" role="group" aria-label={t("purchases.medicine")}>
        <span className="field-label">{t("purchases.medicine")}</span>
        <MedicineSearchSelect
          value={line.medicine?.id ?? ""}
          onSelect={(m) => onChange(withMedicine(line, m))}
          placeholder={t("purchases.selectMedicine")}
        />
      </div>
      {units.length > 0 && (
        <Field label={t("purchases.buyingUnit")}>
          <select value={line.unitId} onChange={(e) => onChange(withUnit(line, e.target.value))}>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {getUnitOptionLabel(u, arabic, baseName)}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field
        label={t("purchases.qty")}
        hint={line.medicine && factor !== 1 && count !== null ? t("purchases.baseCount", { count, unit: baseName }) : undefined}
      >
        <input type="number" min="1" step="1" required value={line.quantity} onChange={(e) => onChange({ ...line, quantity: e.target.value })} />
      </Field>
      <Field label={t(units.length > 1 ? "purchases.packagePrice" : "purchases.unitPrice")}>
        <input type="number" min="0" step="0.01" required value={line.price} onChange={(e) => onChange({ ...line, price: e.target.value })} />
      </Field>
      <div className="pur-line-end row">
        <span className="strong">
          <Amount value={lineTotal(line)} />
        </span>
        <button type="button" className="icon-button text-danger" aria-label={t("purchases.removeLine")} disabled={!onRemove} onClick={onRemove}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};
