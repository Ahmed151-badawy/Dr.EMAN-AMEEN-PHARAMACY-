import React from "react";
import { Filter } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import type { NotificationView } from "./useNotifications";

const TABS: NotificationView["tab"][] = ["active", "unread", "all", "resolved"];
const SEVERITIES: NotificationView["severity"][] = ["all", "critical", "warning", "info"];
const TYPES: NotificationView["type"][] = ["all", "low_stock", "expiring_soon", "expired", "stockout_predicted", "reorder_suggested"];

interface FilterBarProps {
  view: NotificationView;
  onChange: (view: NotificationView) => void;
}

export const NotificationFilterBar: React.FC<FilterBarProps> = ({ view, onChange }) => {
  const { t } = useI18n();
  return (
    <div className="alert-filters">
      <div className="alert-tabs" role="tablist" aria-label={t("notifications.title")}>
        {TABS.map((tab) => (
          <button key={tab} type="button" role="tab" aria-selected={view.tab === tab} onClick={() => onChange({ ...view, tab })}>
            {t(`notifications.filters.${tab}`)}
          </button>
        ))}
      </div>
      <div className="alert-selects">
        <Filter size={14} />
        <select
          className="control"
          aria-label={t("notifications.severityFilter")}
          value={view.severity}
          onChange={(e) => onChange({ ...view, severity: e.target.value as NotificationView["severity"] })}
        >
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>{t(`notifications.severities.${s}`)}</option>
          ))}
        </select>
        <select
          className="control"
          aria-label={t("notifications.typeFilter")}
          value={view.type}
          onChange={(e) => onChange({ ...view, type: e.target.value as NotificationView["type"] })}
        >
          {TYPES.map((s) => (
            <option key={s} value={s}>{t(`notifications.types.${s}`)}</option>
          ))}
        </select>
      </div>
    </div>
  );
};
