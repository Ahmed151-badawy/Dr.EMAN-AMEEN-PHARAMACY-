import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, PackageCheck, Sliders, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import type { NavItemKey } from "../../components/layout/navigation";
import { useI18n } from "../../i18n/i18nContext";
import { inventoryApi } from "../../services/api/inventory";
import { Panel, QueryRows } from "./Panel";

const look = (reason: string) => {
  if (reason === "sale") return { tone: "sale", icon: <TrendingDown size={16} /> };
  if (reason === "sale_return") return { tone: "return", icon: <TrendingUp size={16} /> };
  if (reason === "purchase_received") return { tone: "purchase", icon: <PackageCheck size={16} /> };
  if (reason.includes("write_off")) return { tone: "write-off", icon: <Trash2 size={16} /> };
  return { tone: "other", icon: <Sliders size={16} /> };
};

export const RecentMovements: React.FC<{ onNavigate: (tab: NavItemKey) => void }> = ({ onNavigate }) => {
  const { t, language } = useI18n();
  const movements = useQuery({
    queryKey: ["dashboard", "movements"],
    queryFn: () => inventoryApi.getMovements({ limit: 8 }),
  });
  const time = (value: string) =>
    new Date(value).toLocaleTimeString(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
      hour: "numeric",
      minute: "numeric",
      hour12: true,
    });

  return (
    <Panel
      icon={<Activity size={20} color="var(--color-primary)" />}
      title={t("dashboard.recentActivity.title")}
      subtitle={t("dashboard.recentActivity.subtitle")}
      linkText={t("common.viewDetails")}
      onOpen={() => onNavigate("inventory")}
    >
      <QueryRows query={movements} empty={t("dashboard.recentActivity.noActivity")}>
        {(movement) => {
          const { tone, icon } = look(movement.reason);
          const change = movement.quantity_change;
          return (
            <div key={movement.id} className="movement">
              <span className={`movement-icon movement-${tone}`}>{icon}</span>
              <div className="grow">
                <div className="panel-row-name">{movement.medicine_name || movement.medicine_id}</div>
                <div className="panel-row-note">
                  {t(`dashboard.recentActivity.types.${movement.reason}`)} • {time(movement.created_at)}
                </div>
              </div>
              <span className={`movement-change ${change > 0 ? "movement-in" : "movement-out"}`} dir="ltr">
                {change > 0 ? `+${change}` : change}
              </span>
            </div>
          );
        }}
      </QueryRows>
    </Panel>
  );
};
