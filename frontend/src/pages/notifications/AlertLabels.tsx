import React from "react";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import type { Notification, NotificationSeverity } from "../../types";

const ICONS = {
  critical: <AlertCircle size={20} color="var(--color-danger)" />,
  warning: <AlertTriangle size={20} color="var(--color-warning)" />,
  info: <Info size={20} color="var(--color-secondary)" />,
};
const VARIANTS = { critical: "danger", warning: "warning", info: "info" } as const;

export const SeverityIcon: React.FC<{ severity: NotificationSeverity }> = ({ severity }) => (
  <span className="alert-icon">{ICONS[severity]}</span>
);

export const AlertBadges: React.FC<{ item: Notification }> = ({ item }) => {
  const { t } = useI18n();
  return (
    <>
      <Badge variant={VARIANTS[item.severity]}>{t(`notifications.severities.${item.severity}`)}</Badge>
      <Badge>{t(`notifications.types.${item.type}`)}</Badge>
    </>
  );
};
