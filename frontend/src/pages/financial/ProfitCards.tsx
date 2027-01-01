import React from "react";
import { CheckCircle2, DollarSign, Layers, Receipt, TrendingDown } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { money, num } from "../../lib/format";
import { Badge } from "../../components/ui/Badge";
import { FinancialSummary } from "../../services/api/financial";
import { StatCard } from "./StatCard";

export const ProfitCards: React.FC<{ summary: FinancialSummary | undefined }> = ({ summary }) => {
  const { t } = useI18n();
  const text = (key: string) => ({ label: t(`financial.kpi.${key}`), hint: t(`financial.kpi.${key}Sub`) });
  const margin = (percent: number | undefined, profit: number | undefined, variant: "info" | "success") => (
    <Badge variant={num(profit) < 0 ? "danger" : variant}>
      <bdi dir="ltr">{num(percent)}%</bdi>
    </Badge>
  );
  return (
    <section className="stack-sm">
      <h2 className="fin-section">{t("financial.sectionProfit")}</h2>
      <div className="grid">
        <StatCard {...text("salesInvoiced")} value={summary?.sales_invoiced} corner={<DollarSign size={18} color="var(--color-primary)" />} />
        <StatCard {...text("salesReturns")} value={summary && -num(summary.returns_amount)} corner={<TrendingDown size={18} color="var(--color-danger)" />} />
        <StatCard {...text("netSales")} value={summary?.net_sales} accent="primary" corner={<CheckCircle2 size={18} color="var(--color-primary)" />} />
        <StatCard {...text("cogs")} value={summary?.cogs} corner={<Layers size={18} color="var(--color-warning)" />} />
        <StatCard {...text("grossProfit")} value={summary?.gross_profit} accent="secondary" corner={margin(summary?.gross_margin_pct, summary?.gross_profit, "info")} />
        <StatCard {...text("operatingExpenses")} value={summary?.operating_expenses} corner={<Receipt size={18} color="var(--color-danger)" />} />
        <StatCard {...text("netProfit")} value={summary?.net_profit} accent="success" corner={margin(summary?.net_margin_pct, summary?.net_profit, "success")} />
      </div>
      {num(summary?.insurance_shortfall) > 0 && (
        <p className="notice notice-warning">{t("financial.shortfall", { amount: money(summary?.insurance_shortfall) })}</p>
      )}
    </section>
  );
};
