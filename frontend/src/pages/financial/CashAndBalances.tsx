import React from "react";
import { Building2, CreditCard, ShieldCheck } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { Card } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { FinancialSummary } from "../../services/api/financial";
import { Amount } from "./shared/Amount";
import { StatCard } from "./StatCard";

const CashTable: React.FC<{ summary: FinancialSummary }> = ({ summary: s }) => {
  const { t } = useI18n();
  const line = (label: string, value: number, kind?: "total" | "result") => (
    <div className={`row row-between fin-cash-line${kind ? ` fin-cash-${kind}` : ""}`}>
      <dt>{label}</dt>
      <dd>
        <Amount value={value} plain={!kind} />
      </dd>
    </div>
  );
  return (
    <Card>
      <div className="grid fin-cash">
        <dl>
          {line(t("financial.cash.directSales"), s.direct_paid_sales)}
          {line(t("financial.cash.customers"), s.customer_payments_collected)}
          {line(t("financial.cash.insurers"), s.insurance_payments)}
          {line(t("financial.cash.refunds"), -num(s.direct_return_refunds))}
          {line(t("financial.cash.payouts"), -num(s.customer_payouts))}
          {line(t("financial.kpi.cashInflow"), s.cash_inflow, "total")}
        </dl>
        <dl>
          {line(t("financial.kpi.operatingExpenses"), s.operating_expenses)}
          {line(t("financial.cash.suppliers"), s.supplier_payments)}
          {line(t("financial.kpi.cashOutflow"), s.cash_outflow, "total")}
        </dl>
      </div>
      <dl>{line(t("financial.kpi.netCashFlow"), s.net_cash_flow, "result")}</dl>
    </Card>
  );
};

export const CashAndBalances: React.FC<{ summary: FinancialSummary | undefined }> = ({ summary }) => {
  const { t } = useI18n();
  return (
    <>
      <section className="stack-sm">
        <h2 className="fin-section">{t("financial.sectionCash")}</h2>
        {summary ? <CashTable summary={summary} /> : <Skeleton height="200px" />}
      </section>
      <section className="stack-sm">
        <h2 className="fin-section">
          {t("financial.sectionBalances")} <span className="small muted">{t("financial.balancesNote")}</span>
        </h2>
        <div className="grid">
          <StatCard
            label={t("financial.kpi.creditReceivables")}
            hint={t("financial.kpi.creditReceivablesSub")}
            value={summary?.credit_receivables}
            corner={<CreditCard size={18} color="var(--color-warning)" />}
          />
          <StatCard
            label={t("financial.insuranceReceivables")}
            hint={t("financial.insuranceReceivablesHint")}
            value={summary?.insurance_receivables}
            corner={<ShieldCheck size={18} color="var(--color-warning)" />}
          />
          <StatCard
            label={t("financial.kpi.inventoryValue")}
            hint={t("financial.kpi.inventoryValueSub")}
            value={summary?.inventory_value}
            corner={<Building2 size={18} color="var(--color-primary)" />}
          />
        </div>
      </section>
    </>
  );
};
