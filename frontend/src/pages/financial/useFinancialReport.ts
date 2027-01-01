import { useQuery } from "@tanstack/react-query";
import { financialApi } from "../../services/api/financial";
import { Period } from "./period";

/** Every figure of the overview, worked out by the server for the chosen period. */
export function useFinancialReport(period: Period) {
  const { start_date, end_date } = period;
  const key = (part: string) => ["financial", part, start_date, end_date];
  return {
    summary: useQuery({ queryKey: key("summary"), queryFn: () => financialApi.getSummary(period) }),
    daily: useQuery({ queryKey: key("daily"), queryFn: () => financialApi.getDailyBreakdown(period) }),
    comparison: useQuery({ queryKey: key("comparison"), queryFn: () => financialApi.getPeriodComparison(period) }),
    expenseShares: useQuery({
      queryKey: key("expense-breakdown"),
      queryFn: () => financialApi.getExpenseBreakdown(period),
    }),
  };
}

export type FinancialReport = ReturnType<typeof useFinancialReport>;
