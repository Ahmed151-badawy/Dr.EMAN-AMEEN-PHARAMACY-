import React, { useState } from "react";
import { toArabic } from "../../services/api/arabicMessages";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertCircle, AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import type { NavItemKey } from "../../components/layout/navigation";
import { Badge } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import { forecastsApi } from "../../services/api/forecasts";
import { notificationsApi } from "../../services/api/notifications";
import type { DemandForecast, Notification } from "../../types";
import { Panel, QueryRows } from "./Panel";

const TABS = ["stockouts", "reorders", "alerts"] as const;

export const Intelligence: React.FC<{ onNavigate: (tab: NavItemKey) => void }> = ({ onNavigate }) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<(typeof TABS)[number]>("stockouts");

  const stockouts = useQuery({
    queryKey: ["dashboard", "stockouts"],
    queryFn: () => forecastsApi.list({ stockout_within_days: 7, limit: 10 }),
  });
  const reorders = useQuery({
    queryKey: ["dashboard", "reorders"],
    queryFn: () => forecastsApi.list({ needs_reorder: true, limit: 10 }),
  });
  const alerts = useQuery({
    queryKey: ["dashboard", "alerts"],
    queryFn: () => notificationsApi.list({ resolved: false, limit: 10 }),
  });

  return (
    <Panel
      icon={<Sparkles size={20} color="var(--color-secondary)" />}
      title={t("dashboard.intelligence.title")}
      subtitle={t("dashboard.intelligence.subtitle")}
      linkText={t("dashboard.intelligence.viewAllForecasts")}
      onOpen={() => onNavigate("forecasts")}
    >
      <div className="segments" role="tablist" aria-label={t("dashboard.intelligence.title")}>
        {TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>
            {t(`dashboard.intelligence.${name}`)}
          </button>
        ))}
      </div>
      {tab === "stockouts" && (
        <QueryRows query={stockouts} empty={<AllGood text={t("dashboard.intelligence.allHealthy")} />}>
          {(forecast) => <StockoutRow key={forecast.id} forecast={forecast} />}
        </QueryRows>
      )}
      {tab === "reorders" && (
        <QueryRows query={reorders} empty={<AllGood text={t("dashboard.intelligence.noReorders")} />}>
          {(forecast) => <ReorderRow key={forecast.id} forecast={forecast} />}
        </QueryRows>
      )}
      {tab === "alerts" && (
        <QueryRows query={alerts} empty={<AllGood text={t("dashboard.intelligence.noAlerts")} />}>
          {(alert) => <AlertRow key={alert.id} alert={alert} />}
        </QueryRows>
      )}
    </Panel>
  );
};

const AllGood: React.FC<{ text: string }> = ({ text }) => (
  <>
    <CheckCircle2 size={32} color="var(--color-success)" />
    <strong>{text}</strong>
  </>
);

const StockoutRow: React.FC<{ forecast: DemandForecast }> = ({ forecast }) => {
  const { t } = useI18n();
  const days = forecast.days_until_stockout ?? 0;
  const tone = days <= 2 ? "danger" : "warning";
  return (
    <div className={`panel-row panel-row-${tone}`}>
      <div className="grow">
        <div className="panel-row-name">{forecast.medicine_name || forecast.medicine_id}</div>
        <div className="panel-row-note">
          {t("dashboard.intelligence.currentStock", { stock: forecast.current_stock ?? 0 })} •{" "}
          {t("dashboard.intelligence.dailyDemand", { demand: forecast.predicted_daily_demand })}
        </div>
      </div>
      <Badge variant={tone}>
        {days === 0 ? t("dashboard.intelligence.stockoutToday") : t("dashboard.intelligence.stockoutInDays", { days })}
      </Badge>
    </div>
  );
};

const ReorderRow: React.FC<{ forecast: DemandForecast }> = ({ forecast }) => {
  const { t } = useI18n();
  return (
    <div className="panel-row">
      <div className="grow">
        <div className="panel-row-name">{forecast.medicine_name || forecast.medicine_id}</div>
        <div className="panel-row-note">
          {t("dashboard.intelligence.currentStock", { stock: forecast.current_stock ?? 0 })}
        </div>
      </div>
      <Badge variant="info">
        {t("dashboard.intelligence.recommendedReorder", { qty: forecast.recommended_reorder_qty ?? 0 })}
      </Badge>
    </div>
  );
};

const ALERT_LOOK = {
  critical: { variant: "danger", icon: <AlertCircle size={18} color="var(--color-danger)" /> },
  warning: { variant: "warning", icon: <AlertTriangle size={18} color="var(--color-warning)" /> },
  info: { variant: "info", icon: <Activity size={18} color="var(--color-info)" /> },
} as const;

const AlertRow: React.FC<{ alert: Notification }> = ({ alert }) => {
  const { t, language } = useI18n();
  const { variant, icon } = ALERT_LOOK[alert.severity];
  return (
    <div className="panel-row panel-row-alert">
      {icon}
      <div className="grow">
        <div className="panel-row-name">{language === "ar" ? toArabic(alert.title) : alert.title}</div>
        <div className="panel-row-note">{language === "ar" ? toArabic(alert.message) : alert.message}</div>
      </div>
      <Badge variant={variant}>{t(`notifications.severities.${alert.severity}`)}</Badge>
    </div>
  );
};
