import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { Money } from "../sales/Money";
import { isInFavour } from "./balance";

/** What a customer owes, or, marked as such, what the pharmacy owes the customer. */
export const BalanceAmount: React.FC<{ value: number | string | null | undefined }> = ({ value }) => {
  const { t } = useI18n();
  if (isInFavour(value)) {
    return (
      <span className="text-success">
        <Money value={-num(value)} />
        <span className="cust-favour">{t("customers.creditInFavour")}</span>
      </span>
    );
  }
  return (
    <span className={num(value) > 0 ? "text-danger" : undefined}>
      <Money value={value} />
    </span>
  );
};
