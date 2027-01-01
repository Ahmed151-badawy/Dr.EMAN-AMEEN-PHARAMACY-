import React from "react";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Field } from "../../components/ui/Field";
import { PurchaseItem } from "../../types";
import { ItemQuantity } from "./ItemQuantity";
import { Arrival, isValidQuantity } from "./receiving";

export const ReceivedLine: React.FC<{ item: PurchaseItem }> = ({ item }) => {
  const { t } = useI18n();
  return (
    <div className="pur-arrival row row-wrap row-between">
      <span className="strong">{item.medicine_name}</span>
      <div><ItemQuantity item={item} /></div>
      <span className="row text-success small">
        <CheckCircle2 size={16} aria-hidden /> {t("purchases.lineReceived")}
      </span>
    </div>
  );
};

interface ReceiveLineProps {
  item: PurchaseItem;
  arrival: Arrival;
  onChange: (arrival: Arrival) => void;
}

export const ReceiveLine: React.FC<ReceiveLineProps> = ({ item, arrival, onChange }) => {
  const { t } = useI18n();
  const set = (change: Partial<Arrival>) => onChange({ ...arrival, ...change });
  return (
    <div className="pur-arrival stack-sm">
      <div className="row row-wrap row-between">
        <label className="check strong">
          <input type="checkbox" checked={arrival.arrived} onChange={(e) => set({ arrived: e.target.checked })} />
          {item.medicine_name}
        </label>
        <div><ItemQuantity item={item} /></div>
      </div>
      {arrival.arrived ? (
        <div className="pur-arrival-fields">
          <Field
            label={t("purchases.arrivedQuantity")}
            required
            error={!isValidQuantity(arrival, item.quantity) && t("purchases.quantityRange", { max: item.quantity })}
          >
            <input
              type="number"
              min="1"
              max={item.quantity}
              step="1"
              required
              value={arrival.quantity}
              onChange={(e) => set({ quantity: e.target.value })}
            />
          </Field>
          <Field label={t("purchases.expiryDate")} required>
            <input type="date" required value={arrival.expiry} onChange={(e) => set({ expiry: e.target.value })} />
          </Field>
          <Field label={t("purchases.batchNumber")}>
            <input maxLength={100} placeholder="LOT-2027-X" value={arrival.batch} onChange={(e) => set({ batch: e.target.value })} />
          </Field>
        </div>
      ) : (
        <p className="small muted">{t("purchases.notArrived")}</p>
      )}
    </div>
  );
};
