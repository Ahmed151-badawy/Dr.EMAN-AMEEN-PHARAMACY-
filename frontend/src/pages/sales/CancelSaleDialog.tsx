import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { receiptNumber } from "./rules";
import { useCancelSale } from "./useSaleActions";

export const CancelSaleDialog: React.FC<{ saleId: string; onClose: () => void }> = ({ saleId, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [reason, setReason] = useState("");
  const cancelSale = useCancelSale(onClose);
  const trimmed = reason.trim();
  const valid = trimmed.length >= 3;
  const close = () => !cancelSale.isPending && onClose();

  return (
    <Modal
      title={t("sales.cancelTitle", { id: receiptNumber(saleId) })}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={cancelSale.isPending} onClick={close}>
            {t("sales.keepSale")}
          </Button>
          <Button variant="danger" type="submit" form={formId} disabled={!valid} isLoading={cancelSale.isPending}>
            {t("sales.cancelSale")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !cancelSale.isPending) cancelSale.mutate({ id: saleId, reason: trimmed });
        }}
      >
        <p>{t("sales.cancelText")}</p>
        <div className="notice notice-warning">{t("sales.cancelOlder")}</div>
        <Field required label={t("sales.cancelReason")} hint={t("sales.cancelReasonHint")}>
          <textarea
            rows={3}
            required
            minLength={3}
            maxLength={255}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("sales.cancelReasonPlaceholder")}
          />
        </Field>
      </form>
    </Modal>
  );
};
