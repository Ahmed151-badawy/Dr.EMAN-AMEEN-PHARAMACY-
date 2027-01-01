import React from "react";
import { TrendingUp } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { Card } from "../../components/ui/Card";
import { FinancialPeriodComparison } from "../../types";

const Growth: React.FC<{ label: string; percent: number; previous: number; lessIsBetter?: boolean }> = ({
  label,
  percent,
  previous,
  lessIsBetter,
}) => {
  const value = num(percent);
  // A percentage of a loss has no meaning
  const known = num(previous) >= 0;
  const good = lessIsBetter ? value <= 0 : value >= 0;
  return (
    <div>
      <div className="small muted">{label}</div>
      <bdi dir="ltr" className={`strong num${known ? (good ? " text-success" : " text-danger") : ""}`}>
        {known ? `${value > 0 ? "+" : ""}${value}%` : "—"}
      </bdi>
    </div>
  );
};

export const GrowthBanner: React.FC<{ data: FinancialPeriodComparison }> = ({ data }) => {
  const { t } = useI18n();
  return (
    <Card className="row row-wrap row-between fin-growth">
      <div className="row">
        <TrendingUp size={24} color="var(--color-primary)" aria-hidden />
        <div>
          <div className="strong">{t("financial.comparison.title")}</div>
          {data.previous_start_date && data.previous_end_date && (
            <bdi dir="ltr" className="small muted">
              {data.previous_start_date} – {data.previous_end_date}
            </bdi>
          )}
        </div>
      </div>
      <div className="row row-wrap fin-growth-figures">
        <Growth label={t("financial.comparison.salesGrowth")} percent={data.sales_growth_pct} previous={data.previous_net_sales} />
        <Growth label={t("financial.comparison.grossProfitGrowth")} percent={data.gross_profit_growth_pct} previous={data.previous_gross_profit} />
        <Growth label={t("financial.comparison.netProfitGrowth")} percent={data.net_profit_growth_pct} previous={data.previous_net_profit} />
        <Growth label={t("financial.comparison.expenseGrowth")} percent={data.expense_growth_pct} previous={data.previous_expenses} lessIsBetter />
      </div>
    </Card>
  );
};
