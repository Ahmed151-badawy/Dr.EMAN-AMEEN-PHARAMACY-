import React from "react";
import { PieChart } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { Card } from "../../components/ui/Card";
import { ExpenseCategoryBreakdown } from "../../types";
import { Amount } from "./shared/Amount";

export const ExpenseShares: React.FC<{ shares: ExpenseCategoryBreakdown[] }> = ({ shares }) => {
  const { t, language } = useI18n();
  return (
    <Card className="stack fin-chart-card">
      <h3 className="row fin-chart-title">
        <PieChart size={18} color="var(--color-danger)" aria-hidden />
        {t("financial.charts.expenseBreakdown")}
      </h3>
      {shares.length === 0 && <div className="empty">{t("financial.charts.noData")}</div>}
      {shares.map((s) => (
        <div key={s.category_id} className="fin-share">
          <div className="row row-between small">
            <span className="strong">{language === "ar" ? s.category_name_ar : s.category_name}</span>
            <span className="muted">
              <Amount value={s.total_amount} /> (<bdi dir="ltr">{num(s.percentage)}%</bdi>)
            </span>
          </div>
          <div className="fin-share-track">
            <div style={{ width: `${Math.min(num(s.percentage), 100)}%` }} />
          </div>
        </div>
      ))}
    </Card>
  );
};
