import React, { FormEvent, useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { useAddBatch } from "./useStockActions";

export const AddBatchDialog: React.FC<{ medicineId: string; onClose: () => void }> = ({ medicineId, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const addBatch = useAddBatch(medicineId, onClose);
  const [batch, setBatch] = useState({ batch_number: "", expiry_date: "", quantity: "", purchase_price: "" });
  const patch = (part: Partial<typeof batch>) => setBatch((b) => ({ ...b, ...part }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    addBatch.mutate({ ...batch, quantity: Number(batch.quantity), purchase_price: Number(batch.purchase_price) });
  };

  return (
    <Modal
      title={t("medicines.addBatch")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" form={formId} isLoading={addBatch.isPending}>{t("common.save")}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="stack">
        <Field label={t("medicines.batchNumber")}>
          <input
            value={batch.batch_number}
            onChange={(e) => patch({ batch_number: e.target.value })}
            placeholder="BAT-2027-01"
          />
        </Field>
        <Field label={t("medicines.expiryDate")} required>
          <input type="date" value={batch.expiry_date} onChange={(e) => patch({ expiry_date: e.target.value })} required />
        </Field>
        <Field label={t("pos.qty")} hint={t("medicines.batch.quantityHint")} required>
          <input
            type="number"
            min="1"
            value={batch.quantity}
            onChange={(e) => patch({ quantity: e.target.value })}
            required
          />
        </Field>
        <Field label={`${t("medicines.costPrice")} (${t("common.egp")})`} hint={t("medicines.batch.costHint")} required>
          <input
            type="number"
            step="any"
            min="0"
            required
            value={batch.purchase_price}
            onChange={(e) => patch({ purchase_price: e.target.value })}
          />
        </Field>
      </form>
    </Modal>
  );
};
