import React, { FormEvent, useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { newRequestId } from "../../lib/requestId";
import { useI18n } from "../../i18n/i18nContext";
import { WriteOffReason } from "../../services/api/inventory";
import { MedicineBatch } from "../../types";
import { useWriteOff } from "./useStockActions";

export type WriteOffBatch = Pick<MedicineBatch, "id" | "quantity">;

const REASONS: WriteOffReason[] = ["expiry_write_off", "damage_write_off", "manual_adjustment", "stock_take_correction"];

export const WriteOffDialog: React.FC<{ batch: WriteOffBatch; onClose: () => void }> = ({ batch, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const writeOff = useWriteOff(onClose);
  const [requestId] = useState(newRequestId);
  const [reason, setReason] = useState<WriteOffReason>("expiry_write_off");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    writeOff.mutate({ batch_id: batch.id, quantity, reason, client_request_id: requestId, notes: notes.trim() || undefined });
  };

  return (
    <Modal
      title={t("medicines.writeOffTitle")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose}>{t("common.cancel")}</Button>
          <Button variant="danger" type="submit" form={formId} isLoading={writeOff.isPending}>{t("medicines.writeOff")}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="stack">
        <p className="muted">{t("medicines.writeOffDesc")}</p>
        <Field label={t("medicines.writeOffReason")}>
          <select value={reason} onChange={(e) => setReason(e.target.value as WriteOffReason)}>
            {REASONS.map((r) => <option key={r} value={r}>{t(`medicines.reasons.${r}`)}</option>)}
          </select>
        </Field>
        <Field label={t("medicines.writeOffQuantity")} hint={t("medicines.list.atMost", { count: batch.quantity })} required>
          <input
            type="number"
            min="1"
            max={batch.quantity}
            value={quantity}
            onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
            required
          />
        </Field>
        <Field label={t("medicines.writeOffNotes")}>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={255}
            placeholder={t("medicines.list.notesExample")}
          />
        </Field>
      </form>
    </Modal>
  );
};
