import React from "react";
import { Layers, Pill, ReceiptText, RotateCcw } from "lucide-react";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";
import type { ControlledReportSummary } from "../../types";

const CARDS = [
  { text: "totalRecords", field: "total_records", icon: ReceiptText, tone: "records" },
  { text: "totalDispensed", field: "total_sales_base_quantity", icon: Pill, tone: "dispensed" },
  { text: "totalReturned", field: "total_returns_base_quantity", icon: RotateCcw, tone: "returned" },
  { text: "netMovement", field: "net_dispensed_base_quantity", icon: Layers, tone: "net" },
] as const;

export const SummaryCards: React.FC<{ summary?: ControlledReportSummary; isLoading: boolean }> = ({
  summary,
  isLoading,
}) => {
  const { t } = useI18n();
  return (
    <div className="grid">
      {CARDS.map(({ text, field, icon: Icon, tone }) => (
        <div key={field} className={`card-flat controlled-card controlled-${tone}`}>
          <div className="row row-between">
            <div>
              <div className="stat-label">{t(`controlled_reports.kpi.${text}`)}</div>
              <div className="stat-value">
                {isLoading ? <Skeleton width="60px" height="28px" /> : summary?.[field] ?? "-"}
              </div>
            </div>
            <span className="controlled-card-icon">
              <Icon size={22} />
            </span>
          </div>
          <p className="small muted">{t(`controlled_reports.kpi.${text}Desc`)}</p>
        </div>
      ))}
    </div>
  );
};
