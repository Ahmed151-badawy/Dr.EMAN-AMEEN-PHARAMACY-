import React from "react";
import { FileText, PackageCheck } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import { Button } from "../../components/ui/Button";
import { Purchase } from "../../types";
import { Amount } from "../financial/shared/Amount";
import { orderNumber } from "../suppliers/balances";
import { StatusBadge, isOpen } from "./StatusBadge";

interface PurchaseTableProps {
  rows: Purchase[];
  onView: (id: string) => void;
  onReceive: (id: string) => void;
}

export const PurchaseTable: React.FC<PurchaseTableProps> = ({ rows, onView, onReceive }) => {
  const { t, language } = useI18n();
  return (
    <table className="table">
      <thead>
        <tr>
          <th>{t("purchases.orderNumber")}</th>
          <th>{t("purchases.date")}</th>
          <th>{t("purchases.supplier")}</th>
          <th className="num">{t("purchases.total")}</th>
          <th>{t("purchases.status")}</th>
          <th>{t("common.actions")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.id}>
            <td>
              <button type="button" className="pur-number" onClick={() => onView(p.id)}>
                <bdi dir="ltr">{orderNumber(p.id)}</bdi>
              </button>
            </td>
            <td className="muted">{dateTime(p.created_at, language)}</td>
            <td className="strong">{p.supplier_name || "—"}</td>
            <td className="num strong"><Amount value={p.total_amount} /></td>
            <td><StatusBadge status={p.status} /></td>
            <td>
              <div className="row pur-actions">
                <Button size="sm" variant="outline" onClick={() => onView(p.id)} leftIcon={<FileText size={14} />}>
                  {t("purchases.viewOrder")}
                </Button>
                {isOpen(p.status) && (
                  <Button size="sm" onClick={() => onReceive(p.id)} leftIcon={<PackageCheck size={14} />}>
                    {t("purchases.receivePurchase")}
                  </Button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
