import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import type { CreditStatus, CustomerCreditAccount } from "../../types";
import { Choices } from "./Choices";
import { CREDIT_STATUS_KEYS } from "./CreditStatusBadge";
import { useUpdateCredit } from "./useCustomerActions";

interface CreditTermsDialogProps {
  customerId: string;
  credit: CustomerCreditAccount;
  onClose: () => void;
}

/** Credit limit, status and days to pay. Administrators only. */
export const CreditTermsDialog: React.FC<CreditTermsDialogProps> = ({ customerId, credit, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [status, setStatus] = useState<CreditStatus>(credit.credit_status);
  const [limit, setLimit] = useState(String(credit.credit_limit));
  const [days, setDays] = useState(String(credit.payment_terms_days ?? 30));
  const update = useUpdateCredit(customerId, onClose);
  const limitValid = limit.trim() !== "" && Number(limit) >= 0;
  const close = () => !update.isPending && onClose();

  return (
    <Modal
      title={t("customers.configureCreditTitle")}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={update.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={!limitValid} isLoading={update.isPending}>
            {t(update.isPending ? "customers.saving" : "customers.saveCreditConfig")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!limitValid || update.isPending) return;
          update.mutate({
            credit_status: status,
            credit_limit: Number(limit),
            payment_terms_days: days === "" ? null : Number(days),
          });
        }}
      >
        <p className="muted small">{t("customers.configureCreditDesc")}</p>
        <Choices
          label={t("customers.creditStatusLabel")}
          options={CREDIT_STATUS_KEYS}
          value={status}
          onChange={setStatus}
        />
        <Field
          required
          label={t("customers.creditLimitLabel")}
          error={limitValid ? undefined : t("customers.creditLimitInvalid")}
        >
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            required
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </Field>
        <Field label={t("customers.paymentTermsLabel")}>
          <input type="number" inputMode="numeric" min="0" value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
};
