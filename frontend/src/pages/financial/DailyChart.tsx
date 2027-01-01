import React, { ReactNode } from "react";
import { useI18n } from "../../i18n/i18nContext";
import { money, num } from "../../lib/format";
import { Card } from "../../components/ui/Card";
import { DailyFinancialBreakdown } from "../../types";
import { chartScale } from "./chartScale";

interface Series {
  label: string;
  color: string;
  value: (d: DailyFinancialBreakdown) => number | undefined;
}

export const DailyChart: React.FC<{ title: string; icon: ReactNode; days: DailyFinancialBreakdown[]; series: Series[] }> = ({
  title,
  icon,
  days,
  series,
}) => {
  const { t } = useI18n();
  const scale = chartScale(days.flatMap((d) => series.map((s) => num(s.value(d)))));
  const labelEvery = Math.ceil(days.length / 8);
  return (
    <Card className="stack fin-chart-card">
      <h3 className="row fin-chart-title">
        {icon}
        {title}
      </h3>
      {days.length === 0 ? (
        <div className="empty">{t("financial.charts.noData")}</div>
      ) : (
        <div className="fin-chart" role="img" aria-label={title}>
          {days.map((d, i) => (
            <div
              key={d.date}
              className="fin-day"
              title={[d.date, ...series.map((s) => `${s.label}: ${money(s.value(d))}`)].join("\n")}
            >
              <div className="fin-track">
                <i className="fin-zero" style={{ bottom: `${scale.zero}%` }} />
                {series.map((s) => (
                  <div key={s.label} className="fin-slot">
                    <i className="fin-bar" style={{ background: s.color, ...scale.bar(num(s.value(d))) }} />
                  </div>
                ))}
              </div>
              <bdi dir="ltr" className="fin-day-label">
                {i % labelEvery === 0 ? d.date.slice(5) : ""}
              </bdi>
            </div>
          ))}
        </div>
      )}
      <div className="row row-wrap small">
        {series.map((s) => (
          <span key={s.label} className="row fin-legend">
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </Card>
  );
};
