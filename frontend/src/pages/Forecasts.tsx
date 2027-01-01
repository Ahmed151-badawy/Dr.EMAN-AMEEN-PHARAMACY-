import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BrainCircuit, PackagePlus, RefreshCw, TrendingUp } from "lucide-react";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/i18nContext";
import { ForecastFilters, forecastsApi } from "../services/api/forecasts";
import { ForecastDialog } from "./forecasts/ForecastDialog";
import { ForecastTable } from "./forecasts/ForecastTable";
import { GenerateDialog } from "./forecasts/GenerateDialog";
import { ListState } from "./sales/ListState";
import "./forecasts/forecasts.css";

interface ForecastsProps {
  onNavigateToMedicine?: (medicineId: string) => void;
}

const TABS = {
  all: { icon: TrendingUp, empty: "forecasts.emptyAll", filters: {} },
  stockouts: { icon: AlertTriangle, empty: "forecasts.emptyStockouts", filters: { stockout_within_days: 7 } },
  reorders: { icon: PackagePlus, empty: "forecasts.emptyReorders", filters: { needs_reorder: true } },
} satisfies Record<string, { icon: typeof TrendingUp; empty: string; filters: ForecastFilters }>;
type Tab = keyof typeof TABS;

export const Forecasts: React.FC<ForecastsProps> = ({ onNavigateToMedicine }) => {
  const { t } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("all");
  const [medicineId, setMedicineId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const canGenerate = user?.role === "admin" || user?.role === "inventory_manager";
  const query = useQuery({
    queryKey: ["forecasts", "list", tab],
    queryFn: () => forecastsApi.list({ ...TABS[tab].filters, limit: 200 }),
  });
  const forecasts = query.data ?? [];

  return (
    <div className="page">
      <PageHeader icon={<BrainCircuit size={28} />} title={t("forecasts.title")} subtitle={t("forecasts.subtitle")}>
        {canGenerate && (
          <Button onClick={() => setGenerating(true)} leftIcon={<RefreshCw size={18} />}>
            {t("forecasts.generate")}
          </Button>
        )}
      </PageHeader>

      <section className="card-flat stack">
        <div className="tabs" role="tablist">
          {(Object.keys(TABS) as Tab[]).map((key) => {
            const Icon = TABS[key].icon;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className="tab forecast-tab"
                onClick={() => setTab(key)}
              >
                <Icon size={16} />
                {t(`forecasts.tabs.${key}`)}
              </button>
            );
          })}
        </div>
        <ListState
          query={query}
          isEmpty={forecasts.length === 0}
          emptyText={t(TABS[tab].empty)}
          emptyIcon={<TrendingUp size={44} />}
        >
          <ForecastTable forecasts={forecasts} onOpen={setMedicineId} />
        </ListState>
      </section>

      {medicineId && (
        <ForecastDialog
          medicineId={medicineId}
          onClose={() => setMedicineId(null)}
          onNavigateToMedicine={onNavigateToMedicine}
        />
      )}
      {generating && <GenerateDialog onClose={() => setGenerating(false)} />}
    </div>
  );
};
