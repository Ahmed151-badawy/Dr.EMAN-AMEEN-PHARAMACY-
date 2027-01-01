import React from "react";
import { Edit2, FileText, MapPin, Phone, Power, User } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { SupplierBalance } from "../../services/api/suppliers";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Supplier } from "../../types";
import { BalanceAmount } from "./BalanceAmount";

export type SupplierAction = "statement" | "edit" | "activation";

interface SupplierTableProps {
  rows: Supplier[];
  balances: SupplierBalance[];
  onAction: (action: SupplierAction, supplier: Supplier) => void;
}

export const SupplierTable: React.FC<SupplierTableProps> = ({ rows, balances, onAction }) => {
  const { t } = useI18n();
  const balanceOf = new Map(balances.map((b) => [b.supplier_id, b.balance]));
  return (
    <table className="table">
      <thead>
        <tr>
          <th>{t("suppliers.name")}</th>
          <th>{t("suppliers.contactPerson")}</th>
          <th>{t("suppliers.phone")}</th>
          <th className="num">{t("suppliers.balance")}</th>
          <th>{t("common.status")}</th>
          <th>{t("common.actions")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => {
          const balance = balanceOf.get(s.id);
          return (
            <tr key={s.id}>
              <td>
                <button type="button" className="sup-name" onClick={() => onAction("statement", s)}>
                  {s.name}
                </button>
                {s.address && (
                  <div className="sup-detail small muted">
                    <MapPin size={12} aria-hidden /> {s.address}
                  </div>
                )}
              </td>
              <td>
                {s.contact_person ? (
                  <span className="sup-detail">
                    <User size={14} aria-hidden /> {s.contact_person}
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td>
                {s.phone ? (
                  <span className="sup-detail">
                    <Phone size={14} aria-hidden /> <bdi dir="ltr">{s.phone}</bdi>
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td className="num">{balance === undefined ? "—" : <BalanceAmount value={balance} />}</td>
              <td>
                <Badge variant={s.is_active ? "success" : "danger"}>
                  {t(s.is_active ? "suppliers.active" : "suppliers.inactive")}
                </Badge>
              </td>
              <td>
                <div className="row sup-actions">
                  <Button size="sm" variant="outline" onClick={() => onAction("statement", s)} leftIcon={<FileText size={14} />}>
                    {t("suppliers.statement")}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => onAction("edit", s)} leftIcon={<Edit2 size={14} />}>
                    {t("common.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant={s.is_active ? "danger" : "outline"}
                    onClick={() => onAction("activation", s)}
                    leftIcon={<Power size={14} />}
                  >
                    {t(s.is_active ? "suppliers.deactivate" : "suppliers.activate")}
                  </Button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
