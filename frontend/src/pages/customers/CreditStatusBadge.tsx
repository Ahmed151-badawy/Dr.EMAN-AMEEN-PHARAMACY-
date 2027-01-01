import React from "react";
import { Badge, BadgeVariant } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import type { CreditStatus } from "../../types";

export const CREDIT_STATUS_KEYS: Record<CreditStatus, string> = {
  active: "customers.statusActive",
  suspended: "customers.statusSuspended",
  disabled: "customers.statusDisabled",
};

const VARIANTS: Record<CreditStatus, BadgeVariant> = { active: "success", suspended: "warning", disabled: "neutral" };

export const CreditStatusBadge: React.FC<{ status?: CreditStatus }> = ({ status = "disabled" }) => {
  const { t } = useI18n();
  return <Badge variant={VARIANTS[status]}>{t(CREDIT_STATUS_KEYS[status])}</Badge>;
};
