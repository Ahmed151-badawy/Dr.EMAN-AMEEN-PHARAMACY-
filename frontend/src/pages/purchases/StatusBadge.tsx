import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { Badge, BadgeVariant } from "../../components/ui/Badge";
import { PurchaseStatus } from "../../types";

export const STATUSES: Record<PurchaseStatus, { text: string; variant: BadgeVariant }> = {
  ordered: { text: "purchases.statuses.ordered", variant: "warning" },
  partially_received: { text: "purchases.partiallyReceived", variant: "info" },
  received: { text: "purchases.statuses.received", variant: "success" },
  cancelled: { text: "purchases.statuses.cancelled", variant: "danger" },
};

export const isOpen = (status: PurchaseStatus): boolean => status === "ordered" || status === "partially_received";

export const StatusBadge: React.FC<{ status: PurchaseStatus }> = ({ status }) => {
  const { t } = useI18n();
  return <Badge variant={STATUSES[status].variant}>{t(STATUSES[status].text)}</Badge>;
};
