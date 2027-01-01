import React, { useId, useState } from "react";
import { useI18n } from "../../i18n/i18nContext";
import { purchasesApi } from "../../services/api/purchases";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { LoadError } from "../financial/shared/LoadError";
import { useSave } from "../financial/shared/useSave";
import { ItemQuantity } from "./ItemQuantity";
import { isReceived } from "./receiving";
import { STOCK_AND_MONEY, usePurchase } from "./usePurchase";

export const CancelDialog: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [reason, setReason] = useState("");
  const { data: purchase, isError, refetch } = usePurchase(id);
  const partly = purchase?.status === "partially_received";
  const label = t(partly ? "purchases.cancelRest" : "purchases.cancelOrder");
  const cancel = useSave({
    run: () => purchasesApi.cancel(id, reason.trim()),
    message: t(partly ? "purchases.restCancelled" : "purchases.orderCancelled"),
    refresh: STOCK_AND_MONEY,
    onSaved: onClose,
  });
  return (
    <Modal
      title={label}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.back")}
          </Button>
          <Button type="submit" variant="danger" form={formId} disabled={!purchase || reason.trim().length < 3} isLoading={cancel.isPending}>
            {label}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          cancel.mutate(undefined);
        }}
      >
        {!purchase && (isError ? <LoadError onRetry={() => refetch()} /> : <Skeleton height="60px" />)}
        {purchase && (
          <>
            <p className="notice notice-warning">{t(partly ? "purchases.cancelRestText" : "purchases.cancelOrderText")}</p>
            <ul className="pur-missing">
              {purchase.items?.filter((i) => !isReceived(i)).map((i) => (
                <li key={i.id} className="row row-between">
                  <span>{i.medicine_name}</span>
                  <span><ItemQuantity item={i} /></span>
                </li>
              ))}
            </ul>
          </>
        )}
        <Field label={t("common.reason")} hint={t("purchases.reasonHint")} required>
          <input required minLength={3} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
};
