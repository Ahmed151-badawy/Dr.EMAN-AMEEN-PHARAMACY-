import React from "react";
import { Ban, PackageCheck } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { Purchase } from "../../types";
import { Amount } from "../financial/shared/Amount";
import { LoadError } from "../financial/shared/LoadError";
import { orderNumber } from "../suppliers/balances";
import { ItemQuantity } from "./ItemQuantity";
import { StatusBadge, isOpen } from "./StatusBadge";
import { isReceived } from "./receiving";
import { usePurchase } from "./usePurchase";

const Details: React.FC<{ purchase: Purchase }> = ({ purchase }) => {
  const { t, language } = useI18n();
  return (
    <div className="stack">
      <dl className="pur-facts">
        <div>
          <dt>{t("purchases.supplier")}</dt>
          <dd>{purchase.supplier_name || "—"}</dd>
        </div>
        <div>
          <dt>{t("purchases.date")}</dt>
          <dd>{dateTime(purchase.created_at, language)}</dd>
        </div>
        <div>
          <dt>{t("purchases.status")}</dt>
          <dd><StatusBadge status={purchase.status} /></dd>
        </div>
        <div>
          <dt>{t("purchases.total")}</dt>
          <dd><Amount value={purchase.total_amount} /></dd>
        </div>
      </dl>
      {purchase.notes && (
        <p className="small muted">
          <strong>{t("purchases.notes")}:</strong> {purchase.notes}
        </p>
      )}
      <h3>{t("purchases.items")}</h3>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("purchases.medicine")}</th>
              <th>{t("purchases.qty")}</th>
              <th className="num">{t("purchases.unitPrice")}</th>
              <th className="num">{t("purchases.lineTotal")}</th>
              {isOpen(purchase.status) && <th>{t("common.status")}</th>}
            </tr>
          </thead>
          <tbody>
            {purchase.items?.map((item) => (
              <tr key={item.id}>
                <td className="strong">{item.medicine_name}</td>
                <td><ItemQuantity item={item} /></td>
                <td className="num"><Amount value={item.unit_price} currency={false} /></td>
                <td className="num strong"><Amount value={item.total_price} currency={false} /></td>
                {isOpen(purchase.status) && (
                  <td>
                    <Badge variant={isReceived(item) ? "success" : "warning"}>
                      {t(isReceived(item) ? "purchases.lineReceived" : "purchases.lineWaiting")}
                    </Badge>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface DetailsDialogProps {
  id: string;
  onReceive: () => void;
  onCancelOrder: () => void;
  onClose: () => void;
}

export const DetailsDialog: React.FC<DetailsDialogProps> = ({ id, onReceive, onCancelOrder, onClose }) => {
  const { t } = useI18n();
  const { data: purchase, isError, refetch } = usePurchase(id);
  return (
    <Modal
      wide
      title={t("purchases.purchaseId", { id: orderNumber(id).slice(1) })}
      onClose={onClose}
      footer={
        <>
          {purchase && isOpen(purchase.status) && (
            <>
              <Button variant="danger" onClick={onCancelOrder} leftIcon={<Ban size={16} />}>
                {t(purchase.status === "ordered" ? "purchases.cancelOrder" : "purchases.cancelRest")}
              </Button>
              <Button onClick={onReceive} leftIcon={<PackageCheck size={16} />}>
                {t("purchases.receivePurchase")}
              </Button>
            </>
          )}
          <Button variant="outline" onClick={onClose}>
            {t("common.close")}
          </Button>
        </>
      }
    >
      {purchase ? <Details purchase={purchase} /> : isError ? <LoadError onRetry={() => refetch()} /> : <Skeleton height="200px" />}
    </Modal>
  );
};
