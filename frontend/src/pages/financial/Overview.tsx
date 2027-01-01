import React from "react";
import { BarChart3, TrendingUp, Wallet } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Skeleton } from "../../components/ui/Skeleton";
import { CashAndBalances } from "./CashAndBalances";
import { DailyChart } from "./DailyChart";
import { DailyTable } from "./DailyTable";
import { ExpenseShares } from "./ExpenseShares";
import { GrowthBanner } from "./GrowthBanner";
import { ProfitCards } from "./ProfitCards";
import { LoadError } from "./shared/LoadError";
import { FinancialReport } from "./useFinancialReport";

const DailyCharts: React.FC<{ report: FinancialReport }> = ({ report }) => {
  const { t } = useI18n();
  const days = report.daily.data ?? [];
  return (
    <div className="fin-charts">
      <DailyChart
        title={t("financial.charts.salesVsExpenses")}
        icon={<BarChart3 size={18} color="var(--color-primary)" aria-hidden />}
        days={days}
        series={[
          { label: t("financial.table.netSales"), color: "var(--color-primary)", value: (d) => d.net_sales },
          { label: t("financial.table.expenses"), color: "var(--color-danger)", value: (d) => d.operating_expenses },
        ]}
      />
      <DailyChart
        title={t("financial.charts.profitTrend")}
        icon={<TrendingUp size={18} color="var(--color-success)" aria-hidden />}
        days={days}
        series={[
          { label: t("financial.table.grossProfit"), color: "var(--color-secondary)", value: (d) => d.gross_profit },
          { label: t("financial.table.netProfit"), color: "var(--color-success)", value: (d) => d.net_profit },
        ]}
      />
      <DailyChart
        title={t("financial.charts.cashFlowTimeline")}
        icon={<Wallet size={18} color="var(--color-primary)" aria-hidden />}
        days={days}
        series={[
          { label: t("financial.table.cashIn"), color: "var(--color-primary)", value: (d) => d.cash_inflow },
          { label: t("financial.table.cashOut"), color: "var(--color-warning)", value: (d) => d.cash_outflow },
        ]}
      />
      <ExpenseShares shares={report.expenseShares.data ?? []} />
    </div>
  );
};

export const Overview: React.FC<{ report: FinancialReport }> = ({ report }) => {
  const { summary, daily, comparison } = report;
  const failed = [summary, daily, report.expenseShares].filter((q) => q.isError);
  if (failed.length > 0) return <LoadError onRetry={() => failed.forEach((q) => q.refetch())} />;
  return (
    <div className="page">
      {comparison.data && <GrowthBanner data={comparison.data} />}
      <ProfitCards summary={summary.data} />
      <CashAndBalances summary={summary.data} />
      {daily.isLoading ? (
        <Skeleton height="260px" />
      ) : (
        <>
          <DailyCharts report={report} />
          <DailyTable days={daily.data ?? []} summary={summary.data} />
        </>
      )}
    </div>
  );
};
