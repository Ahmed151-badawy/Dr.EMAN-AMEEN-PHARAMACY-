import React, { useState } from "react";
import { BarChart3, FileSpreadsheet, Landmark, Layers, Plus, Printer, Receipt, Wallet } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { CategoriesTab } from "./financial/CategoriesTab";
import { ExpenseDialog } from "./financial/ExpenseDialog";
import { ExpensesTab } from "./financial/ExpensesTab";
import { Overview } from "./financial/Overview";
import { PeriodBar } from "./financial/PeriodBar";
import { SupplierPaymentsTab } from "./financial/SupplierPaymentsTab";
import { DAILY_COLUMNS, dailyCsv, downloadCsv } from "./financial/daily";
import { Preset, presetPeriod } from "./financial/period";
import { useFinancialReport } from "./financial/useFinancialReport";
import { PaymentDialog } from "./suppliers/PaymentDialog";
import "./financial/financial.css";

const TABS = [
  { id: "overview", icon: BarChart3 },
  { id: "expenses", icon: Receipt },
  { id: "categories", icon: Layers },
  { id: "supplierPayments", icon: Wallet },
] as const;

export const Financial: React.FC = () => {
  const { t } = useI18n();
  const { user } = useAuth();
  const { error } = useToast();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const [preset, setPreset] = useState<Preset>("thisMonth");
  const [custom, setCustom] = useState(() => presetPeriod("today"));
  const [dialog, setDialog] = useState<"expense" | "payment" | null>(null);
  const period = preset === "custom" ? custom : presetPeriod(preset);
  const report = useFinancialReport(period);
  const summary = report.summary.data;

  const exportCsv = () => {
    const days = report.daily.data;
    if (!days?.length) return error(t("common.noResults"));
    const headers = ["date", ...DAILY_COLUMNS.map((c) => c.label)].map((key) => t(`financial.table.${key}`));
    downloadCsv(dailyCsv(days, headers), `financial_report_${period.start_date}_to_${period.end_date}.csv`);
  };

  return (
    <div className="page">
      <PageHeader icon={<Landmark size={28} />} title={t("financial.title")} subtitle={t("financial.subtitle")}>
        {user?.role === "admin" && (
          <Button onClick={() => setDialog("expense")} leftIcon={<Plus size={16} />}>
            {t("financial.expenses.addExpense")}
          </Button>
        )}
        <Button variant="secondary" onClick={() => setDialog("payment")} leftIcon={<Wallet size={16} />}>
          {t("financial.supplierPayments.addPayment")}
        </Button>
        <Button variant="outline" onClick={exportCsv} leftIcon={<FileSpreadsheet size={16} />}>
          {t("financial.table.exportCsv")}
        </Button>
        <Button variant="outline" onClick={() => window.print()} leftIcon={<Printer size={16} />}>
          {t("financial.table.printReport")}
        </Button>
      </PageHeader>

      <PeriodBar preset={preset} onPreset={setPreset} period={period} onCustom={setCustom} />

      <div className="tabs fin-tabs" role="tablist">
        {TABS.map(({ id, icon: Icon }) => (
          <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            <Icon size={17} aria-hidden />
            {t(`financial.tabs.${id}`)}
          </button>
        ))}
      </div>

      {tab === "overview" && <Overview report={report} />}
      {tab === "expenses" && <ExpensesTab period={period} summary={summary} onAdd={() => setDialog("expense")} />}
      {tab === "categories" && <CategoriesTab />}
      {tab === "supplierPayments" && (
        <SupplierPaymentsTab period={period} summary={summary} onAdd={() => setDialog("payment")} />
      )}

      {dialog === "expense" && <ExpenseDialog onClose={() => setDialog(null)} />}
      {dialog === "payment" && <PaymentDialog onClose={() => setDialog(null)} />}
    </div>
  );
};
