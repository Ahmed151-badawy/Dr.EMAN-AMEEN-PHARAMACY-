import React, { useState } from "react";
import { Plus, ShoppingBag } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { purchasesApi } from "../services/api/purchases";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { PurchaseStatus } from "../types";
import { PagedList } from "./financial/shared/PagedList";
import { usePagedQuery } from "./financial/shared/usePagedQuery";
import { CancelDialog } from "./purchases/CancelDialog";
import { CreateDialog } from "./purchases/CreateDialog";
import { DetailsDialog } from "./purchases/DetailsDialog";
import { PurchaseTable } from "./purchases/PurchaseTable";
import { ReceiveDialog } from "./purchases/ReceiveDialog";
import { STATUSES } from "./purchases/StatusBadge";
import "./purchases/purchases.css";

type Dialog = { name: "create" } | { name: "details" | "receive" | "cancel"; id: string };

export const Purchases: React.FC = () => {
  const { t } = useI18n();
  const [status, setStatus] = useState<PurchaseStatus | undefined>();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const list = usePagedQuery(["purchases", "list", status], (page) => purchasesApi.list({ status, ...page }));
  const close = () => setDialog(null);
  const tab = (value: PurchaseStatus | undefined, label: string) => (
    <button
      key={label}
      type="button"
      role="tab"
      className="tab"
      aria-selected={status === value}
      onClick={() => setStatus(value)}
    >
      {t(label)}
    </button>
  );

  return (
    <div className="page">
      <PageHeader icon={<ShoppingBag size={28} />} title={t("purchases.title")} subtitle={t("purchases.subtitle")}>
        <Button onClick={() => setDialog({ name: "create" })} leftIcon={<Plus size={18} />}>
          {t("purchases.newPurchase")}
        </Button>
      </PageHeader>

      <Card className="stack">
        <div className="tabs" role="tablist">
          {tab(undefined, "purchases.allStatuses")}
          {(Object.keys(STATUSES) as PurchaseStatus[]).map((s) => tab(s, STATUSES[s].text))}
        </div>
        <PagedList list={list} empty={t("purchases.emptyPurchases")} rangeKey="purchases.pagination">
          {(rows) => (
            <PurchaseTable
              rows={rows}
              onView={(id) => setDialog({ name: "details", id })}
              onReceive={(id) => setDialog({ name: "receive", id })}
            />
          )}
        </PagedList>
      </Card>

      {dialog?.name === "create" && (
        <CreateDialog onCreated={(id) => setDialog({ name: "details", id })} onClose={close} />
      )}
      {dialog?.name === "details" && (
        <DetailsDialog
          id={dialog.id}
          onReceive={() => setDialog({ name: "receive", id: dialog.id })}
          onCancelOrder={() => setDialog({ name: "cancel", id: dialog.id })}
          onClose={close}
        />
      )}
      {dialog?.name === "receive" && <ReceiveDialog id={dialog.id} onClose={close} />}
      {dialog?.name === "cancel" && <CancelDialog id={dialog.id} onClose={close} />}
    </div>
  );
};
