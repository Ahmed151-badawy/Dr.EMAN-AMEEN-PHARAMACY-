import { num } from "../../lib/format";
import { FinancialSummary } from "../../services/api/financial";
import { DailyFinancialBreakdown } from "../../types";

type Value = number | undefined;

interface DailyColumn {
  label: string;
  day: (d: DailyFinancialBreakdown) => Value;
  /** The same figure for the whole period, as the server worked it out */
  total: (s: FinancialSummary) => Value;
  kind?: "deduction" | "result";
}

export const DAILY_COLUMNS: DailyColumn[] = [
  { label: "sales", day: (d) => d.sales_revenue, total: (s) => s.sales_invoiced },
  { label: "returns", day: (d) => d.sales_returns, total: (s) => s.returns_amount, kind: "deduction" },
  { label: "netSales", day: (d) => d.net_sales, total: (s) => s.net_sales, kind: "result" },
  { label: "cogs", day: (d) => d.cogs, total: (s) => s.cogs },
  { label: "grossProfit", day: (d) => d.gross_profit, total: (s) => s.gross_profit, kind: "result" },
  { label: "expenses", day: (d) => d.operating_expenses, total: (s) => s.operating_expenses },
  { label: "netProfit", day: (d) => d.net_profit, total: (s) => s.net_profit, kind: "result" },
  { label: "cashIn", day: (d) => d.cash_inflow, total: (s) => s.cash_inflow },
  { label: "cashOut", day: (d) => d.cash_outflow, total: (s) => s.cash_outflow },
  { label: "netCash", day: (d) => d.net_cash_flow, total: (s) => s.net_cash_flow, kind: "result" },
];

export const dailyCsv = (days: DailyFinancialBreakdown[], headers: string[]): string =>
  [headers, ...days.map((d) => [d.date, ...DAILY_COLUMNS.map((c) => num(c.day(d)).toFixed(2))])]
    .map((row) => row.join(","))
    .join("\n");

export function downloadCsv(text: string, fileName: string): void {
  // The first character tells Excel the file is UTF-8, otherwise Arabic headings are unreadable
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
