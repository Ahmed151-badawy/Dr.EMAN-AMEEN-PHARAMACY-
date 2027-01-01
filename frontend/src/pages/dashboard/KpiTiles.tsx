import React, { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, ChevronLeft, ChevronRight, Coins, Receipt } from "lucide-react";
import type { NavItemKey } from "../../components/layout/navigation";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";
import { money, today } from "../../lib/format";
import { inventoryApi } from "../../services/api/inventory";
import { salesApi } from "../../services/api/sales";

export const KpiTiles: React.FC<{ onNavigate: (tab: NavItemKey) => void }> = ({ onNavigate }) => {
  const { t } = useI18n();
  const day = today();
  const sales = useQuery({ queryKey: ["dashboard", "sales", day], queryFn: () => salesApi.summary(day, day) });
  const lowStock = useQuery({ queryKey: ["dashboard", "low-stock"], queryFn: () => inventoryApi.getLowStock() });
  const expiring = useQuery({ queryKey: ["dashboard", "expiring"], queryFn: () => inventoryApi.getExpiring(30) });
  const lowCount = lowStock.data?.length ?? 0;
  const expiringCount = expiring.data?.length ?? 0;
  const openStock = () => onNavigate("inventory");

  return (
    <div className="kpi-grid">
      <Tile
        tone="primary"
        label={t("dashboard.kpi.todaySales")}
        icon={<Coins size={20} />}
        query={sales}
        value={money(sales.data?.net)}
        unit={t("common.egp")}
        note={t("dashboard.kpi.todaySalesSub")}
      />
      <Tile
        tone="secondary"
        label={t("dashboard.kpi.transactions")}
        icon={<Receipt size={20} />}
        query={sales}
        value={sales.data?.transactions ?? 0}
        unit={t("dashboard.invoices")}
        note={t("dashboard.kpi.transactionsSub")}
      />
      <Tile
        tone={lowCount > 0 ? "warning" : "success"}
        label={t("dashboard.kpi.lowStock")}
        icon={<AlertTriangle size={20} />}
        query={lowStock}
        value={lowCount}
        unit={t("dashboard.products")}
        note={lowCount > 0 ? t("dashboard.kpi.lowStockSub") : t("dashboard.intelligence.allHealthy")}
        onClick={openStock}
      />
      <Tile
        tone={expiringCount > 0 ? "danger" : "success"}
        label={t("dashboard.kpi.expiringSoon")}
        icon={<CalendarClock size={20} />}
        query={expiring}
        value={expiringCount}
        unit={t("dashboard.batches")}
        note={t("dashboard.kpi.expiringSoonSub")}
        onClick={openStock}
      />
    </div>
  );
};

interface TileProps {
  tone: "primary" | "secondary" | "success" | "warning" | "danger";
  label: string;
  icon: ReactNode;
  query: { isLoading: boolean; isError: boolean };
  value: ReactNode;
  unit: string;
  note: string;
  onClick?: () => void;
}

const Tile: React.FC<TileProps> = ({ tone, label, icon, query, value, unit, note, onClick }) => {
  const { t, direction } = useI18n();
  const Chevron = direction === "rtl" ? ChevronLeft : ChevronRight;
  const className = `card-flat kpi kpi-${tone}`;
  const content = (
    <>
      <span className="kpi-head">
        {label}
        <span className="kpi-icon">{icon}</span>
      </span>
      {query.isLoading ? (
        <Skeleton height="32px" width="60%" />
      ) : query.isError ? (
        <span className="text-danger">{t("common.error")}</span>
      ) : (
        <span className="kpi-amount">
          <span className="kpi-value">{value}</span>
          <span className="kpi-unit">{unit}</span>
        </span>
      )}
      <span className="kpi-note">
        {note}
        {onClick && <Chevron size={14} />}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className={className} onClick={onClick}>{content}</button>
  ) : (
    <div className={className}>{content}</div>
  );
};
