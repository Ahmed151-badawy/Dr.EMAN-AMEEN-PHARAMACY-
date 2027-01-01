import React from "react";
import { AlertCircle } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { money, num, sumMoney } from "../../lib/format";
import type { Customer, CustomerCreditAccount } from "../../types";

const AmountRow: React.FC<{ label: string; amount: number | string; className?: string }> = ({ label, amount, className }) => {
  const { t } = useI18n();
  return (
    <div className="row row-between">
      <span className="muted">{label}:</span>
      <span className={`num ${className ?? ""}`}>
        {money(amount)} {t("common.egp")}
      </span>
    </div>
  );
};

/** What the debt becomes with this sale. */
const afterSale = (credit: CustomerCreditAccount, total: number) => {
  const debt = sumMoney([credit.outstanding_balance, total]);
  return { debt, left: Math.max(0, sumMoney([credit.credit_limit, -debt])), exceeded: debt > num(credit.credit_limit) };
};

interface CreditSummaryProps {
  customer: Customer | null;
  credit: CustomerCreditAccount | undefined;
  isLoading: boolean;
  total: number;
}

export const CreditSummary: React.FC<CreditSummaryProps> = ({ customer, credit, isLoading, total }) => {
  const { t } = useI18n();
  if (!customer) {
    return (
      <div className="notice notice-warning">
        <AlertCircle size={16} />
        <span>{t("pos.customerRequiredForCredit")}</span>
      </div>
    );
  }
  if (isLoading) return <Skeleton height="80px" />;
  if (!credit) return <div className="notice notice-danger">{t("pos.creditNotLoaded")}</div>;

  const { debt, left, exceeded } = afterSale(credit, total);
  const status = credit.credit_status;
  const warning =
    status === "disabled" ? t("pos.creditDisabled")
    : status === "suspended" ? t("pos.creditSuspended")
    : exceeded ? t("pos.creditLimitExceeded")
    : null;
  return (
    <div className="pos-box">
      <div className="row row-between">
        <span className="strong">{t("pos.creditSummary")}</span>
        <Badge variant={status === "active" ? "success" : status === "suspended" ? "warning" : "danger"}>
          {t(`pos.creditState.${status}`)}
        </Badge>
      </div>
      <AmountRow label={t("pos.outstandingDebt")} amount={credit.outstanding_balance} />
      <AmountRow label={t("pos.creditLimit")} amount={credit.credit_limit} />
      <hr className="pos-rule" />
      <AmountRow label={t("pos.projectedDebt")} amount={debt} className={exceeded ? "strong text-danger" : "strong"} />
      <AmountRow label={t("pos.remainingCredit")} amount={left} className="strong" />
      {warning && <div className="text-danger strong pos-tiny">{warning}</div>}
    </div>
  );
};

interface CreditDialogProps {
  customer: Customer;
  credit: CustomerCreditAccount;
  total: number;
  onConfirm: () => void;
  onClose: () => void;
}

export const CreditDialog: React.FC<CreditDialogProps> = ({ customer, credit, total, onConfirm, onClose }) => {
  const { t } = useI18n();
  const { debt, left } = afterSale(credit, total);
  return (
    <Modal
      title={t("pos.confirmCreditTitle")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("pos.cancel")}
          </Button>
          <Button onClick={onConfirm}>{t("pos.confirmCreditAction")}</Button>
        </>
      }
    >
      <p className="muted">{t("pos.confirmCreditDesc")}</p>
      <div className="pos-box">
        <div className="row row-between">
          <span className="muted">{t("pos.customer")}:</span>
          <span className="strong">{customer.name}</span>
        </div>
        <AmountRow label={t("pos.outstandingDebt")} amount={credit.outstanding_balance} />
        <AmountRow label={t("pos.total")} amount={total} className="strong" />
        <hr className="pos-rule" />
        <AmountRow label={t("pos.projectedDebt")} amount={debt} className="strong" />
        <AmountRow label={t("pos.creditLimit")} amount={credit.credit_limit} />
        <AmountRow label={t("pos.remainingCredit")} amount={left} className="strong" />
      </div>
    </Modal>
  );
};
