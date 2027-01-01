import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar, ExternalLink } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { forecastsApi } from "../../services/api/forecasts";
import type { MedicineForecastDetail } from "../../types";
import { ListState } from "../sales/ListState";

interface ForecastDialogProps {
  medicineId: string;
  onClose: () => void;
  onNavigateToMedicine?: (medicineId: string) => void;
}

export const ForecastDialog: React.FC<ForecastDialogProps> = ({ medicineId, onClose, onNavigateToMedicine }) => {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ["forecasts", "detail", medicineId],
    queryFn: () => forecastsApi.get(medicineId, 30),
  });

  return (
    <Modal
      wide
      title={query.data?.forecast.medicine_name || t("forecasts.detailTitle")}
      onClose={onClose}
      footer={
        <>
          {onNavigateToMedicine && (
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                onNavigateToMedicine(medicineId);
              }}
              leftIcon={<ExternalLink size={16} />}
            >
              {t("notifications.viewMedicine")}
            </Button>
          )}
          <Button onClick={onClose}>{t("common.close")}</Button>
        </>
      }
    >
      <ListState query={query}>{query.data && <Details detail={query.data} />}</ListState>
    </Modal>
  );
};

const Details: React.FC<{ detail: MedicineForecastDetail }> = ({ detail: { forecast, history } }) => {
  const { t } = useI18n();
  const days = forecast.days_until_stockout ?? null;
  return (
    <div className="stack">
      <p className="muted small">{t("forecasts.detailSubtitle", { name: forecast.medicine_name || "" })}</p>
      <dl className="forecast-facts">
        <div>
          <dt>{t("forecasts.currentStock")}</dt>
          <dd>{forecast.current_stock ?? "—"}</dd>
        </div>
        <div>
          <dt>{t("forecasts.dailyDemand")}</dt>
          <dd className="forecast-key">
            {num(forecast.predicted_daily_demand).toFixed(1)} {t("forecasts.unitsPerDay")}
          </dd>
        </div>
        <div>
          <dt>{t("forecasts.stockoutDate")}</dt>
          <dd>{days === null ? "—" : t("forecasts.stockoutIn", { days })}</dd>
        </div>
        <div>
          <dt>{t("forecasts.reorderQty")}</dt>
          <dd className="forecast-key">
            {forecast.recommended_reorder_qty ? <bdi dir="ltr">+{forecast.recommended_reorder_qty}</bdi> : "—"}
          </dd>
        </div>
      </dl>

      {forecast.notes && (
        <div className="forecast-note">
          <strong>{t("forecasts.notes")}:</strong> {forecast.notes}
        </div>
      )}

      <h3 className="row forecast-heading">
        <Calendar size={16} />
        {t("forecasts.historyTable")}
      </h3>
      {history.length > 0 ? (
        <div className="forecast-history">
          <table className="table">
            <thead>
              <tr>
                <th>{t("forecasts.date")}</th>
                <th className="num">{t("forecasts.quantitySold")}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((day) => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  <td className={`num ${day.quantity_sold > 0 ? "strong forecast-key" : "muted"}`}>
                    {day.quantity_sold > 0 ? `${day.quantity_sold} ${t("common.units")}` : 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">{t("forecasts.zeroDemand")}</p>
      )}
    </div>
  );
};
