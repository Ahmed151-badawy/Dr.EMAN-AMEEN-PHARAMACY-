import React from "react";
import { CheckCircle2, Plus, ShieldAlert } from "lucide-react";
import { UseQueryResult } from "@tanstack/react-query";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { ExpiringItem, LowStockItem } from "../../types";
import { ListState } from "./ListState";
import { usePages } from "./Pager";
import { WriteOffBatch } from "./WriteOffDialog";

interface LowStockTabProps {
  query: UseQueryResult<LowStockItem[]>;
  canManage: boolean;
  onAddBatch: (medicineId: string) => void;
}

export const LowStockTab: React.FC<LowStockTabProps> = ({ query, canManage, onAddBatch }) => {
  const { t } = useI18n();
  const { rows, pager } = usePages(query.data ?? []);
  return (
    <ListState query={query} isEmpty={rows.length === 0} emptyIcon={<CheckCircle2 size={40} className="text-success" />} emptyText={t("medicines.emptyLowStock")}>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("medicines.movementMedicine")}</th>
              <th>{t("medicines.barcode")}</th>
              <th>{t("medicines.currentStock")}</th>
              <th>{t("medicines.minimumStock")}</th>
              <th className="med-actions">{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.medicine_id}>
                <td className="strong med-name-cell">{item.name}</td>
                <td className="muted">{item.barcode || "—"}</td>
                <td>
                  <Badge variant={item.current_stock === 0 ? "danger" : "warning"}>
                    {item.current_stock} {t("common.units")}
                  </Badge>
                </td>
                <td className="muted">{item.minimum_stock} {t("common.units")}</td>
                <td className="med-actions">
                  {canManage && (
                    <Button size="sm" onClick={() => onAddBatch(item.medicine_id)} leftIcon={<Plus size={14} />}>
                      {t("medicines.addBatch")}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
    </ListState>
  );
};

interface ExpiringTabProps {
  query: UseQueryResult<ExpiringItem[]>;
  canManage: boolean;
  onWriteOff: (batch: WriteOffBatch) => void;
}

export const ExpiringTab: React.FC<ExpiringTabProps> = ({ query, canManage, onWriteOff }) => {
  const { t } = useI18n();
  const { rows, pager } = usePages(query.data ?? []);
  return (
    <ListState query={query} isEmpty={rows.length === 0} emptyIcon={<CheckCircle2 size={40} className="text-success" />} emptyText={t("medicines.emptyExpiring")}>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("medicines.movementMedicine")}</th>
              <th>{t("medicines.batchNumber")}</th>
              <th>{t("medicines.expiryDate")}</th>
              <th>{t("pos.qty")}</th>
              <th>{t("common.status")}</th>
              <th className="med-actions">{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.batch_id}>
                <td className="strong med-name-cell">{item.medicine_name}</td>
                <td className="muted">{item.batch_number || "—"}</td>
                <td className="med-nowrap">{item.expiry_date}</td>
                <td className="strong">{item.quantity}</td>
                <td>
                  {item.days_left < 0 ? (
                    <Badge variant="danger">
                      {t("medicines.expired")} ({t("medicines.expiredAgo", { days: Math.abs(item.days_left) })})
                    </Badge>
                  ) : (
                    <Badge variant="warning">{t("medicines.daysRemaining", { days: item.days_left })}</Badge>
                  )}
                </td>
                <td className="med-actions">
                  {canManage && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => onWriteOff({ id: item.batch_id, quantity: item.quantity })}
                      leftIcon={<ShieldAlert size={14} />}
                    >
                      {t("medicines.writeOff")}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
    </ListState>
  );
};
