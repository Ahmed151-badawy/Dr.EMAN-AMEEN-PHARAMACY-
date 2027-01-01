import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { PurchaseItem } from "../../types";

export const ItemQuantity: React.FC<{ item: PurchaseItem }> = ({ item }) => {
  const { t } = useI18n();
  return (
    <>
      <span className="strong">
        {item.quantity} <bdi>{item.unit_name || t("common.units")}</bdi>
      </span>
      {num(item.conversion_factor ?? 1) !== 1 && (
        <div className="small muted">{t("purchases.baseCountPlain", { count: num(item.base_quantity) })}</div>
      )}
    </>
  );
};
