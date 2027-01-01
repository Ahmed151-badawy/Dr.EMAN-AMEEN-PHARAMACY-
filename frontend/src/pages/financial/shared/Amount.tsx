import React from "react";
import { useI18n } from "../../../i18n/i18nContext";
import { money, num } from "../../../lib/format";

interface AmountProps {
  value: number | string | null | undefined;
  currency?: boolean;
  /** Keep the normal colour below zero, for amounts that are always deducted */
  plain?: boolean;
}

/** Money with its minus sign on the left in Arabic too, red below zero. */
export const Amount: React.FC<AmountProps> = ({ value, currency = true, plain }) => {
  const { t } = useI18n();
  return (
    <span className={`num${!plain && num(value) < 0 ? " text-danger" : ""}`}>
      <bdi dir="ltr">{money(value)}</bdi>
      {currency && ` ${t("common.egp")}`}
    </span>
  );
};
