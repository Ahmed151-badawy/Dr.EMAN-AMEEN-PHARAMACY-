import React from "react";
import { Minus, Plus, ShieldAlert, ShoppingCart, Trash2 } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Skeleton } from "../../components/ui/Skeleton";
import { money, num } from "../../lib/format";
import { formatPackagingBreakdown } from "../../utils/packaging";
import { CartItem, lineTotal, sellableUnits, shortMedicines } from "./cart";
import { MedicineName } from "./MedicineName";
import type { Cart } from "./useCart";

const UnitChoice: React.FC<{ item: CartItem; onChange: (unitId: string) => void }> = ({ item, onChange }) => {
  const { t, language } = useI18n();
  const isArabic = language === "ar";
  const units = sellableUnits(item.medicine);
  if (units.length > 1) {
    return (
      <label className="pos-unit">
        {t("medicines.unitSelectorLabel")}
        <select value={item.unitId ?? ""} onChange={(e) => onChange(e.target.value)}>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {isArabic ? u.unit_name_ar : u.unit_name_en} (x{num(u.conversion_factor)}) - {t("pos.unitPrice", { price: money(u.selling_price) })}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const name = item.unit ? (isArabic ? item.unit.unit_name_ar : item.unit.unit_name_en) : item.medicine.base_unit_name || t("pos.unit");
  return (
    <span className="pos-unit-fixed">
      {name} • {t("pos.unitPrice", { price: money(item.unitPrice) })}
    </span>
  );
};

const Line: React.FC<{ item: CartItem; isShort: boolean; cart: Cart }> = ({ item, isShort, cart }) => {
  const { t, language } = useI18n();
  const { medicine, quantity, key } = item;
  return (
    <li className="pos-line">
      <div className="pos-line-main">
        <div className="pos-line-name">
          <MedicineName medicine={medicine} />
          {medicine.is_controlled && (
            <span className="pos-controlled-tag">
              <ShieldAlert size={10} />
              {t("pos.controlledTag")}
            </span>
          )}
        </div>
        <UnitChoice item={item} onChange={(unitId) => cart.setUnit(key, unitId)} />
        {isShort && (
          <div className="text-danger pos-tiny">
            {t("pos.shortStock", {
              stock: formatPackagingBreakdown(medicine.sellable_stock ?? 0, medicine.package_units, language === "ar", medicine.base_unit_name),
            })}
          </div>
        )}
      </div>
      <div className="pos-quantity">
        <button type="button" onClick={() => cart.setQuantity(key, quantity - 1)} aria-label={t("pos.decrease")}>
          <Minus size={14} />
        </button>
        <input
          type="number"
          min="1"
          value={quantity}
          aria-label={t("pos.qty")}
          onChange={(e) => {
            const typed = parseInt(e.target.value, 10);
            if (typed > 0) cart.setQuantity(key, typed);
          }}
        />
        <button type="button" onClick={() => cart.setQuantity(key, quantity + 1)} aria-label={t("pos.increase")}>
          <Plus size={14} />
        </button>
      </div>
      <div className="pos-line-total num">{money(lineTotal(quantity, item.unitPrice))}</div>
      <button
        type="button"
        className="icon-button"
        onClick={() => cart.setQuantity(key, 0)}
        title={t("common.delete")}
        aria-label={t("common.delete")}
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
};

export const CartLines: React.FC<{ cart: Cart }> = ({ cart }) => {
  const { t } = useI18n();
  const short = shortMedicines(cart.items);
  if (cart.status === "loading") return <Skeleton height="90px" />;
  if (cart.lines.length === 0) {
    return (
      <div className="pos-empty">
        <ShoppingCart size={36} />
        <div className="strong">{t("pos.emptyCart")}</div>
        <div className="small">{t("pos.emptyCartDesc")}</div>
      </div>
    );
  }
  return (
    <ul className="pos-lines">
      {cart.items.map((item) => (
        <Line key={item.key} item={item} isShort={short.has(item.medicineId)} cart={cart} />
      ))}
    </ul>
  );
};
