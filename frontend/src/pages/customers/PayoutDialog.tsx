import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import { newRequestId } from "../../lib/requestId";
import { creditApi } from "../../services/api/credit";

/** Hands back, in cash, what the pharmacy owes a customer after a return. */
export const PayoutDialog: React.FC<{ customerId: string; owed: number; onClose: () => void }> = ({ customerId, owed, onClose }) => {
  const { t } = useI18n();
  const toast = useToast();
  const queries = useQueryClient();
  const formId = useId();
  const [requestId] = useState(newRequestId);
  const [amount, setAmount] = useState(owed.toFixed(2));
  const payout = useMutation({
    mutationFn: () => creditApi.payOut(customerId, amount, requestId),
    onSuccess: () => {
      toast.success(t("customers.payoutDone", { amount: money(amount) }));
      ["customers", "shifts", "dashboard", "financial"].forEach((key) => queries.invalidateQueries({ queryKey: [key] }));
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  const valid = Number(amount) > 0 && Number(amount) <= owed;

  return (
    <Modal
      title={t("customers.payout")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" form={formId} disabled={!valid} isLoading={payout.isPending}>{t("customers.payout")}</Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !payout.isPending) payout.mutate();
        }}
      >
        <p>{t("customers.payoutText", { amount: money(owed) })}</p>
        <Field label={t("common.amount")} required>
          <input type="number" min="0.01" max={owed} step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
};
