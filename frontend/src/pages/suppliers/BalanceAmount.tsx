import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { Amount } from "../financial/shared/Amount";

/** Below zero the supplier owes the pharmacy, which is said in words: a bare minus is easy to misread. */
export const BalanceAmount: React.FC<{ value: string }> = ({ value }) => {
  const { t } = useI18n();
  return (
    <>
      <span className="strong">
        <Amount value={value} plain />
      </span>
      {num(value) < 0 && <div className="small muted">{t("suppliers.owesUs")}</div>}
    </>
  );
};
