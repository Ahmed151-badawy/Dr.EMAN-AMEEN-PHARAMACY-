import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { money, num } from "../../lib/format";
import type { PaymentMethod, SaleReturn } from "../../types";
import { Money } from "./Money";
import { customerRefund } from "./rules";

interface RefundSummaryProps {
  result: SaleReturn;
  medicine: string;
  paymentMethod: PaymentMethod;
}

export const RefundSummary: React.FC<RefundSummaryProps> = ({ result, medicine, paymentMethod }) => {
  const { t } = useI18n();
  const onAccount = paymentMethod === "credit";
  return (
    <div className="stack" role="status">
      <p>{t("sales.returnDone", { qty: result.quantity, medicine })}</p>
      <div className="sale-box">
        <div className="stat-label">{t(onAccount ? "sales.refundOffDebt" : "sales.refundToHandOver")}</div>
        <div className="stat-value">
          <Money value={customerRefund(result)} />
        </div>
      </div>
      {onAccount && <p className="muted small">{t("sales.refundOffDebtHint")}</p>}
      {num(result.insurer_part) !== 0 && (
        <div className="notice">{t("sales.refundInsurerPart", { amount: money(result.insurer_part) })}</div>
      )}
    </div>
  );
};
