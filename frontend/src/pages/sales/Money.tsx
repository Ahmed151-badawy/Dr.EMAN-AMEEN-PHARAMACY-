import React from "react";
import { money } from "../../lib/format";
import { useI18n } from "../../i18n/i18nContext";

/** An amount with its currency. The number keeps its sign in front in Arabic too. */
export const Money: React.FC<{ value: number | string | null | undefined; sign?: "+" | "-" }> = ({ value, sign = "" }) => {
  const { t } = useI18n();
  return (
    <span className="num">
      <bdi dir="ltr">
        {sign}
        {money(value)}
      </bdi>{" "}
      {t("common.egp")}
    </span>
  );
};
