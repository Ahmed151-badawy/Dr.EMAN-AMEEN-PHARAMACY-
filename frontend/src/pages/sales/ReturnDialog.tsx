import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { newRequestId } from "../../lib/requestId";
import type { SaleItemOut } from "../../services/api/sales";
import type { PaymentMethod } from "../../types";
import { RefundSummary } from "./RefundSummary";
import { leftToReturn, parseReturnQuantity } from "./rules";
import { useReturnItem } from "./useSaleActions";

interface ReturnDialogProps {
  item: SaleItemOut;
  paymentMethod: PaymentMethod;
  onClose: () => void;
}

export const ReturnDialog: React.FC<ReturnDialogProps> = ({ item, paymentMethod, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  // One id for the life of the dialog: trying again after a failure never records a second return
  const [requestId] = useState(newRequestId);
  const [quantityText, setQuantityText] = useState("1");
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const returnItem = useReturnItem();

  const max = leftToReturn(item);
  const quantity = parseReturnQuantity(quantityText, max);
  const unit = item.unit_name || t("common.units");

  const close = () => {
    if (returnItem.isPending) return;
    // After a lost connection the return may have been recorded all the same
    if (returnItem.isError) returnItem.refresh();
    onClose();
  };

  const submit = () => {
    if (quantity === null) return;
    returnItem.mutate(
      { sale_item_id: item.id, quantity, reason: reason.trim() || null, restock, client_request_id: requestId },
      { onSettled: () => setConfirming(false) }
    );
  };

  if (returnItem.data) {
    return (
      <Modal
        key="done"
        title={t("sales.returnTitle")}
        onClose={onClose}
        footer={<Button onClick={onClose}>{t("sales.done")}</Button>}
      >
        <RefundSummary result={returnItem.data} medicine={item.medicine_name} paymentMethod={paymentMethod} />
      </Modal>
    );
  }

  return (
    <>
      <Modal
        key="form"
        title={t("sales.returnTitle")}
        onClose={close}
        footer={
          <>
            <Button variant="outline" onClick={close}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" type="submit" form={formId} disabled={quantity === null}>
              {t("sales.returnItem")}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (quantity !== null) setConfirming(true);
          }}
        >
          <p className="muted small">{t("sales.returnDesc")}</p>
          <div className="sale-box">
            <div className="strong">{item.medicine_name}</div>
            <div>
              {t("sales.qtySold")}: <strong>{item.quantity}</strong> {unit}
            </div>
            {item.returned_quantity > 0 && (
              <div>
                {t("sales.alreadyReturned")}: <strong>{item.returned_quantity}</strong> {unit}
              </div>
            )}
            <div>
              {t("sales.leftToReturn")}: <strong>{max}</strong> {unit}
            </div>
          </div>
          <Field
            required
            label={t("sales.returnQuantity")}
            hint={t("sales.returnQuantityHint", { max })}
            error={quantity === null ? t("sales.returnQuantityInvalid", { max }) : undefined}
          >
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={max}
              required
              value={quantityText}
              onChange={(e) => setQuantityText(e.target.value)}
            />
          </Field>
          <Field label={t("sales.returnReason")}>
            <input
              value={reason}
              maxLength={255}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("sales.returnReasonPlaceholder")}
            />
          </Field>
          <label className="check">
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
            {t("sales.restockOption")}
          </label>
        </form>
      </Modal>
      {confirming && quantity !== null && (
        <Modal
          title={t("sales.returnConfirmTitle")}
          onClose={() => !returnItem.isPending && setConfirming(false)}
          footer={
            <>
              <Button variant="outline" disabled={returnItem.isPending} onClick={() => setConfirming(false)}>
                {t("common.back")}
              </Button>
              <Button variant="danger" isLoading={returnItem.isPending} onClick={submit}>
                {t("sales.returnItem")}
              </Button>
            </>
          }
        >
          <p>
            {t(restock ? "sales.returnConfirmText" : "sales.returnConfirmNoRestock", {
              qty: quantity,
              medicine: item.medicine_name,
            })}
          </p>
        </Modal>
      )}
    </>
  );
};
