import React from "react";
import { Plus, ShieldAlert } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import { medicinesApi } from "../../services/api/medicines";
import { WriteOffBatch } from "./WriteOffDialog";

interface BatchListProps {
  medicineId: string;
  canManage: boolean;
  onAddBatch: () => void;
  onWriteOff: (batch: WriteOffBatch) => void;
}

export const BatchList: React.FC<BatchListProps> = ({ medicineId, canManage, onAddBatch, onWriteOff }) => {
  const { t } = useI18n();
  const { data: batches = [], isLoading, error } = useQuery({
    queryKey: ["medicines", "batches", medicineId],
    queryFn: () => medicinesApi.listBatches(medicineId),
  });
  // The server hides costs from cashiers
  const showCost = batches.some((b) => b.purchase_price != null);

  const table = (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>{t("medicines.batchNumber")}</th>
            <th>{t("medicines.expiryDate")}</th>
            <th>{t("pos.qty")}</th>
            {showCost && <th>{t("medicines.costPrice")}</th>}
            {canManage && <th className="med-actions">{t("common.actions")}</th>}
          </tr>
        </thead>
        <tbody>
          {batches.map((b) => (
            <tr key={b.id}>
              <td className="strong">{b.batch_number || "—"}</td>
              <td className="med-nowrap">{b.expiry_date}</td>
              <td className="strong">{b.quantity}</td>
              {showCost && <td>{b.purchase_price != null ? money(b.purchase_price) : "—"}</td>}
              {canManage && (
                <td className="med-actions">
                  {b.quantity > 0 && (
                    <Button size="sm" variant="danger" onClick={() => onWriteOff(b)} leftIcon={<ShieldAlert size={14} />}>
                      {t("medicines.writeOff")}
                    </Button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <section className="stack-sm">
      <div className="row row-between row-wrap">
        <h3 className="med-section-title">{t("medicines.batches")}</h3>
        {canManage && (
          <Button size="sm" variant="outline" onClick={onAddBatch} leftIcon={<Plus size={14} />}>
            {t("medicines.addBatch")}
          </Button>
        )}
      </div>
      {isLoading ? (
        <Skeleton height="60px" />
      ) : batches.length > 0 ? (
        table
      ) : error ? (
        <div className="notice notice-danger" role="alert">{error.message}</div>
      ) : (
        <div className="empty">{t("medicines.noBatches")}</div>
      )}
    </section>
  );
};
