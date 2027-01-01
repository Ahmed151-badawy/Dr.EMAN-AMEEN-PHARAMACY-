import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { Card } from "../../components/ui/Card";
import { FinancialSummary } from "../../services/api/financial";
import { DailyFinancialBreakdown } from "../../types";
import { DAILY_COLUMNS } from "./daily";
import { Amount } from "./shared/Amount";

export const DailyTable: React.FC<{ days: DailyFinancialBreakdown[]; summary: FinancialSummary | undefined }> = ({
  days,
  summary,
}) => {
  const { t } = useI18n();
  const cells = (value: (c: (typeof DAILY_COLUMNS)[number]) => number | undefined) =>
    DAILY_COLUMNS.map((c) => (
      <td key={c.label} className={`num${c.kind === "result" ? " strong" : ""}`}>
        <Amount value={c.kind === "deduction" ? -num(value(c)) : value(c)} currency={false} />
      </td>
    ));
  return (
    <Card className="stack">
      <h3>{t("financial.table.title")}</h3>
      {days.length === 0 ? (
        <div className="empty">{t("financial.charts.noData")}</div>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("financial.table.date")}</th>
                {DAILY_COLUMNS.map((c) => (
                  <th key={c.label} className="num">
                    {t(`financial.table.${c.label}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date}>
                  <td className="strong fin-nowrap">{d.date}</td>
                  {cells((c) => c.day(d))}
                </tr>
              ))}
            </tbody>
            {summary && (
              <tfoot>
                <tr className="strong">
                  <td>{t("common.total")}</td>
                  {cells((c) => c.total(summary))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </Card>
  );
};
