import React, { useId } from "react";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import type { CartTotals } from "./cart";

export const Totals: React.FC<{ totals: CartTotals; discount: string; onDiscount: (text: string) => void }> = ({
  totals,
  discount,
  onDiscount,
}) => {
  const { t } = useI18n();
  const id = useId();
  return (
    <section className="pos-section">
      <div className="row row-between muted">
        <span>{t("pos.subtotal")}</span>
        <span className="num">
          {money(totals.subtotal)} {t("common.egp")}
        </span>
      </div>
      <div className="row row-between muted">
        <label htmlFor={id}>{t("pos.discount")}</label>
        <input
          id={id}
          className="control pos-discount"
          type="number"
          min="0"
          max={totals.subtotal}
          step="0.01"
          value={discount}
          onChange={(e) => onDiscount(e.target.value.replace("-", ""))}
          placeholder="0.00"
          aria-invalid={!totals.discountValid}
        />
      </div>
      {!totals.discountValid && (
        <div className="field-error" role="alert">
          {t("pos.discountInvalid")}
        </div>
      )}
      <div className="pos-total">
        <span>{t("pos.total")}</span>
        <span className="num">
          {money(totals.total)} {t("common.egp")}
        </span>
      </div>
    </section>
  );
};
