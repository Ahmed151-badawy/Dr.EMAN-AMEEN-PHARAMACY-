import React from "react";
import { Calendar } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Card } from "../../components/ui/Card";
import { PRESETS, Period, Preset, movePeriod } from "./period";

interface PeriodBarProps {
  preset: Preset;
  onPreset: (preset: Preset) => void;
  period: Period;
  onCustom: (period: Period) => void;
}

export const PeriodBar: React.FC<PeriodBarProps> = ({ preset, onPreset, period, onCustom }) => {
  const { t } = useI18n();
  const dateInput = (field: keyof Period, label: string) => (
    <input
      type="date"
      className="control fin-date"
      aria-label={label}
      value={period[field]}
      onChange={(e) => e.target.value && onCustom(movePeriod(period, { [field]: e.target.value }))}
    />
  );
  return (
    <Card className="row row-wrap row-between">
      <div className="row row-wrap fin-presets">
        <Calendar size={18} color="var(--color-primary)" aria-hidden />
        {PRESETS.map((p) => (
          <button key={p} type="button" className="fin-preset" aria-pressed={preset === p} onClick={() => onPreset(p)}>
            {t(`financial.periods.${p}`)}
          </button>
        ))}
      </div>
      {preset === "custom" ? (
        <div className="row row-wrap">
          {dateInput("start_date", t("financial.fromDate"))}
          {dateInput("end_date", t("financial.toDate"))}
        </div>
      ) : (
        <bdi dir="ltr" className="small muted">
          {period.start_date} – {period.end_date}
        </bdi>
      )}
    </Card>
  );
};
