import React, { useId, useState } from "react";
import { useI18n } from "../../i18n/i18nContext";
import { ReceivePurchasePayload, purchasesApi } from "../../services/api/purchases";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { PurchaseItem } from "../../types";
import { LoadError } from "../financial/shared/LoadError";
import { useSave } from "../financial/shared/useSave";
import { orderNumber } from "../suppliers/balances";
import { ReceiveLine, ReceivedLine } from "./ReceiveLine";
import { Arrival, isReceived, leavesRest, newArrival, receivePayload } from "./receiving";
import { STOCK_AND_MONEY, usePurchase } from "./usePurchase";

export const ReceiveDialog: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const { data: purchase, isError, refetch } = usePurchase(id);
  const [arrivals, setArrivals] = useState<Record<string, Arrival>>({});
  const [confirming, setConfirming] = useState(false);
  const arrivalOf = (item: PurchaseItem) => arrivals[item.id] ?? newArrival(item);
  const waiting = purchase?.items?.filter((i) => !isReceived(i)) ?? [];
  const received = purchase?.items?.filter(isReceived) ?? [];
  const payload = receivePayload(waiting, arrivalOf);

  const receive = useSave({
    run: (body: ReceivePurchasePayload) => purchasesApi.receive(id, body),
    message: t("purchases.receiveSuccess"),
    refresh: STOCK_AND_MONEY,
    onSaved: onClose,
  });

  return (
    <>
      <Modal
        wide
        title={t("purchases.receiveTitle")}
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={formId} disabled={!payload}>
              {t("purchases.receivePurchase")}
            </Button>
          </>
        }
      >
        {purchase ? (
          <form
            id={formId}
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              setConfirming(true);
            }}
          >
            <p className="small muted">
              {t("purchases.receiveDesc")} {t("purchases.partialHint")}
            </p>
            {waiting.map((item) => (
              <ReceiveLine
                key={item.id}
                item={item}
                arrival={arrivalOf(item)}
                onChange={(arrival) => setArrivals({ ...arrivals, [item.id]: arrival })}
              />
            ))}
            {received.map((item) => (
              <ReceivedLine key={item.id} item={item} />
            ))}
          </form>
        ) : isError ? (
          <LoadError onRetry={() => refetch()} />
        ) : (
          <Skeleton height="200px" />
        )}
      </Modal>
      {confirming && payload && (
        <Modal
          title={t("purchases.receiveConfirmTitle")}
          onClose={() => setConfirming(false)}
          footer={
            <>
              <Button variant="outline" onClick={() => setConfirming(false)}>
                {t("common.back")}
              </Button>
              <Button isLoading={receive.isPending} onClick={() => receive.mutate(payload)}>
                {t("purchases.receivePurchase")}
              </Button>
            </>
          }
        >
          <div className="stack-sm">
            <p>{t("purchases.receiveConfirmText", { id: orderNumber(id).slice(1), count: payload.items.length })}</p>
            {leavesRest(waiting, arrivalOf) && <p className="notice">{t("purchases.restStays")}</p>}
          </div>
        </Modal>
      )}
    </>
  );
};
