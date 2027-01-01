import React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import type { SaleItemOut, SaleOut } from "../../services/api/sales";
import { Money } from "./Money";
import { SaleStatusBadge } from "./SaleStatusBadge";
import { leftToReturn } from "./rules";

interface SaleDetailsProps {
  sale: SaleOut;
  /** Left out when the user may not take returns */
  onReturn?: (item: SaleItemOut) => void;
}

export const SaleDetails: React.FC<SaleDetailsProps> = ({ sale, onReturn }) => {
  const { t, language } = useI18n();
  const canReturn = (item: SaleItemOut) => !!onReturn && sale.status !== "void" && leftToReturn(item) > 0;
  const showActions = sale.items.some(canReturn);

  return (
    <div className="stack">
      {sale.status === "void" && (
        <div className="notice notice-danger">{t("sales.cancelledBecause", { reason: sale.void_reason || "-" })}</div>
      )}

      <dl className="sale-meta">
        <div>
          <dt>{t("sales.date")}</dt>
          <dd>{dateTime(sale.created_at, language)}</dd>
        </div>
        <div>
          <dt>{t("sales.customer")}</dt>
          <dd>{sale.customer_name || t("sales.walkIn")}</dd>
        </div>
        <div>
          <dt>{t("sales.payment")}</dt>
          <dd>{t(`sales.paymentMethods.${sale.payment_method}`)}</dd>
        </div>
        <div>
          <dt>{t("sales.status")}</dt>
          <dd>
            <SaleStatusBadge status={sale.status} />
          </dd>
        </div>
      </dl>

      <h3 className="sale-heading">{t("sales.items")}</h3>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("sales.medicine")}</th>
              <th>{t("sales.batch")}</th>
              <th className="num">{t("pos.qty")}</th>
              <th className="num">{t("sales.unitPrice")}</th>
              <th className="num">{t("sales.lineTotal")}</th>
              {showActions && <th className="num">{t("common.actions")}</th>}
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td className="strong">{item.medicine_name}</td>
                <td className="muted">{item.batch_number || "-"}</td>
                <td className="num">
                  <span className="strong">{item.quantity}</span>
                  {item.returned_quantity > 0 && (
                    <div className="small text-danger">{t("sales.returnedCount", { count: item.returned_quantity })}</div>
                  )}
                </td>
                <td className="num">
                  <Money value={item.unit_price} />
                </td>
                <td className="num strong">
                  <Money value={item.total_price} />
                </td>
                {showActions && (
                  <td className="num">
                    {canReturn(item) && (
                      <Button size="sm" variant="danger" onClick={() => onReturn?.(item)} leftIcon={<RotateCcw size={13} />}>
                        {t("sales.returnItem")}
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="sale-totals">
        <div>
          <dt>{t("sales.discount")}</dt>
          <dd>
            <Money value={sale.discount} />
          </dd>
        </div>
        <div className="sale-total">
          <dt>{t("sales.total")}</dt>
          <dd>
            <Money value={sale.total_amount} />
          </dd>
        </div>
      </dl>
    </div>
  );
};
