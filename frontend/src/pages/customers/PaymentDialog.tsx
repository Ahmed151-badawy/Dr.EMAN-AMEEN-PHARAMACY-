import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import { newRequestId } from "../../lib/requestId";
import type { CustomerPaymentMethod } from "../../types";
import { BalanceAmount } from "./BalanceAmount";
import { Choices } from "./Choices";
import { paymentProblem } from "./balance";
import { PAYMENT_METHOD_KEYS } from "./paymentMethods";
import { useRecordPayment } from "./useCustomerActions";

interface PaymentDialogProps {
  customerId: string;
  /** The debt when the dialog was opened */
  owed: number;
  onClose: () => void;
}

export const PaymentDialog: React.FC<PaymentDialogProps> = ({ customerId, owed, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  // One id for the life of the dialog: trying again after a failure never records a second payment
  const [requestId] = useState(newRequestId);
  const [amount, setAmount] = useState(owed.toFixed(2));
  const [method, setMethod] = useState<CustomerPaymentMethod>("cash");
  const [notes, setNotes] = useState("");
  const payment = useRecordPayment(customerId, onClose);
  const problem = paymentProblem(amount, owed);

  const close = () => {
    if (payment.isPending) return;
    // After a lost connection the payment may have been recorded all the same
    if (payment.isError) payment.refresh();
    onClose();
  };

  return (
    <Modal
      title={t("customers.recordPaymentTitle")}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={payment.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={problem !== null} isLoading={payment.isPending}>
            {t(payment.isPending ? "customers.recordingPayment" : "customers.recordPayment")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (problem || payment.isPending) return;
          payment.mutate({
            amount: Number(amount),
            payment_method: method,
            notes: notes.trim() || null,
            client_request_id: requestId,
          });
        }}
      >
        <p className="muted small">{t("customers.recordPaymentDesc")}</p>
        <div className="cust-tile row row-wrap row-between">
          <span className="muted">{t("customers.outstandingBalance")}</span>
          <span className="cust-tile-value">
            <BalanceAmount value={owed} />
          </span>
        </div>
        <Field
          required
          label={t("customers.paymentAmountLabel")}
          error={problem ? t(`customers.${problem}`, { max: money(owed) }) : undefined}
        >
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max={owed}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
          />
        </Field>
        <Choices
          label={t("customers.paymentMethodLabel")}
          options={PAYMENT_METHOD_KEYS}
          value={method}
          onChange={setMethod}
        />
        <Field label={t("customers.paymentNotesLabel")}>
          <input
            value={notes}
            maxLength={255}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t("customers.paymentNotesPlaceholder")}
          />
        </Field>
      </form>
    </Modal>
  );
};
