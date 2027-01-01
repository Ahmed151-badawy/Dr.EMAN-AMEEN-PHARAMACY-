import React from "react";
import { BarChart2 } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import type { DemandForecast } from "../../types";

interface ForecastTableProps {
  forecasts: DemandForecast[];
  onOpen: (medicineId: string) => void;
}

export const ForecastTable: React.FC<ForecastTableProps> = ({ forecasts, onOpen }) => {
  const { t } = useI18n();
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>{t("forecasts.medicine")}</th>
            <th>{t("forecasts.currentStock")}</th>
            <th>{t("forecasts.dailyDemand")}</th>
            <th>{t("forecasts.stockoutDate")}</th>
            <th>{t("forecasts.reorderQty")}</th>
            <th>{t("forecasts.method")}</th>
            <th className="num">{t("common.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {forecasts.map((forecast) => (
            <tr key={forecast.id || forecast.medicine_id}>
              <td>
                <button type="button" className="forecast-name" onClick={() => onOpen(forecast.medicine_id)}>
                  {forecast.medicine_name || forecast.medicine_id.slice(0, 8)}
                </button>
                {forecast.notes && <div className="small muted">{forecast.notes}</div>}
              </td>
              <td className="strong">
                {forecast.current_stock ?? "—"} {t("common.units")}
              </td>
              <td>
                <span className="strong">{num(forecast.predicted_daily_demand).toFixed(1)}</span>{" "}
                <span className="small muted">{t("forecasts.unitsPerDay")}</span>
              </td>
              <td>
                <Stockout forecast={forecast} />
              </td>
              <td>
                {(forecast.recommended_reorder_qty ?? 0) > 0 ? (
                  <Badge variant="success">
                    {t("forecasts.reorderBadge", { qty: forecast.recommended_reorder_qty ?? 0 })}
                  </Badge>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
              <td className="small muted">{t(`forecasts.methods.${forecast.method}`)}</td>
              <td className="num">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onOpen(forecast.medicine_id)}
                  leftIcon={<BarChart2 size={14} />}
                >
                  {t("forecasts.viewDetail")}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const Stockout: React.FC<{ forecast: DemandForecast }> = ({ forecast }) => {
  const { t } = useI18n();
  const days = forecast.days_until_stockout ?? null;
  if (!forecast.predicted_stockout_date || days === null) {
    return <span className="muted">{t("forecasts.noStockout")}</span>;
  }
  if (days === 0) return <Badge variant="danger">{t("forecasts.stockoutToday")}</Badge>;
  return <Badge variant={days <= 7 ? "warning" : "neutral"}>{t("forecasts.stockoutIn", { days })}</Badge>;
};
