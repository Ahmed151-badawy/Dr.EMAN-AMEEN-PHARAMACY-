import React from "react";
import { Clock } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import type { NavItemKey } from "../components/layout/navigation";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/i18nContext";
import { Intelligence } from "./dashboard/Intelligence";
import { KpiTiles } from "./dashboard/KpiTiles";
import { QuickActions } from "./dashboard/QuickActions";
import { RecentMovements } from "./dashboard/RecentMovements";
import "./dashboard/dashboard.css";

interface DashboardProps {
  onNavigate: (tab: NavItemKey) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const date = new Intl.DateTimeFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="page dashboard animate-fade-in">
      <PageHeader
        title={t("dashboard.greeting", { name: user?.full_name || user?.username || "" })}
        subtitle={t("dashboard.subtitle")}
      >
        <div className="dashboard-date">
          <Clock size={16} color="var(--color-secondary)" />
          {date}
        </div>
      </PageHeader>
      <KpiTiles onNavigate={onNavigate} />
      <QuickActions onNavigate={onNavigate} />
      <div className="dashboard-columns">
        <Intelligence onNavigate={onNavigate} />
        <RecentMovements onNavigate={onNavigate} />
      </div>
    </div>
  );
};
