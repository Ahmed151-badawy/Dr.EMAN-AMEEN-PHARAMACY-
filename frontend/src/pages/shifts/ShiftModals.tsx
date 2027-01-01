import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { newRequestId } from "../../lib/requestId";
import { Shift, shiftsApi } from "../../services/api/shifts";

interface Props {
  shift: Shift;
  onClose: () => void;
  onDone: (shift: Shift) => void;
}

export const MoveCashModal: React.FC<Props> = ({ shift, onClose, onDone }) => {
  const { t } = useI18n();
  const [requestId] = useState(newRequestId);
  const [out, setOut] = useState(true);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () => shiftsApi.moveCash(shift.id, out ? `-${amount}` : amount, reason.trim(), requestId),
    onSuccess: onDone,
  });
  const ready = Number(amount) > 0 && reason.trim();

  return (
    <Modal
      title={t("shifts.moveCash")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" form="move-cash" disabled={!ready} isLoading={save.isPending}>{t("common.save")}</Button>
        </>
      }
    >
      <form id="move-cash" className="stack" onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate(); }}>
        <Field label={t("shifts.direction")}>
          <select value={out ? "out" : "in"} onChange={(e) => setOut(e.target.value === "out")}>
            <option value="out">{t("shifts.takeOut")}</option>
            <option value="in">{t("shifts.putIn")}</option>
          </select>
        </Field>
        <Field label={t("common.amount")} required>
          <input type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label={t("common.reason")} required>
          <input maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("shifts.reasonExample")} />
        </Field>
        {save.error && <p className="notice notice-danger" role="alert">{save.error.message}</p>}
      </form>
    </Modal>
  );
};

const NOTES = [200, 100, 50, 20, 10, 5, 1];

export const CloseShiftModal: React.FC<Props> = ({ shift, onClose, onDone }) => {
  const { t } = useI18n();
  const [pieces, setPieces] = useState<Record<number, string>>({});
  const [typed, setTyped] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const counted = typed ?? String(NOTES.reduce((sum, n) => sum + n * (Number(pieces[n]) || 0), 0));
  const close = useMutation({ mutationFn: () => shiftsApi.close(shift.id, counted, notes.trim()), onSuccess: onDone });
  const ready = counted !== "" && Number(counted) >= 0;

  return (
    <Modal
      title={t("shifts.close")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" form="close-shift" disabled={!ready} isLoading={close.isPending}>{t("shifts.confirmClose")}</Button>
        </>
      }
    >
      <form id="close-shift" className="stack" onSubmit={(e) => { e.preventDefault(); if (ready) close.mutate(); }}>
        <p className="muted">{t("shifts.countHelp")}</p>
        <div className="grid-2">
          {NOTES.map((n) => (
            <Field key={n} label={t("shifts.notesOf", { value: n })}>
              <input
                type="number" min="0" step="1" inputMode="numeric" value={pieces[n] ?? ""}
                onChange={(e) => { setTyped(null); setPieces({ ...pieces, [n]: e.target.value }); }}
              />
            </Field>
          ))}
        </div>
        <Field label={t("shifts.counted")} hint={t("shifts.countedHint")} required>
          <input type="number" min="0" step="0.01" inputMode="decimal" value={counted} onChange={(e) => setTyped(e.target.value)} />
        </Field>
        <Field label={t("common.notes")}>
          <textarea maxLength={500} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {close.error && <p className="notice notice-danger" role="alert">{close.error.message}</p>}
      </form>
    </Modal>
  );
};
