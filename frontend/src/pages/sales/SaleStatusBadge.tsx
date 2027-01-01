import React from "react";
import { Badge, BadgeVariant } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import type { SaleStatus } from "../../types";

const VARIANTS: Record<SaleStatus, BadgeVariant> = {
  completed: "success",
  partially_returned: "warning",
  returned: "danger",
  void: "danger",
};

export const SaleStatusBadge: React.FC<{ status: SaleStatus }> = ({ status }) => {
  const { t } = useI18n();
  return <Badge variant={VARIANTS[status]}>{t(`sales.statuses.${status}`)}</Badge>;
};
