import React from "react";
import { AlertTriangle } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import { money, num } from "../../lib/format";

/** A selling price, or a clear warning when none was entered */
export const PriceTag: React.FC<{ value: number | string | null | undefined }> = ({ value }) => {
  const { t } = useI18n();
  if (num(value) > 0) {
    return <span className="num strong">{money(value)} {t("common.egp")}</span>;
  }
  return (
    <span title={t("medicines.list.noPriceHint")}>
      <Badge variant="warning" icon={<AlertTriangle size={13} aria-hidden />}>
        {t("medicines.list.noPrice")}
      </Badge>
    </span>
  );
};
