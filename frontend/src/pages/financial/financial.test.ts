import { expect, test } from "vitest";
import { DailyFinancialBreakdown } from "../../types";
import { chartScale } from "./chartScale";
import { dailyCsv } from "./daily";
import { movePeriod, presetPeriod } from "./period";

test("periods use local days, also just after midnight", () => {
  const now = new Date(2026, 2, 1, 0, 30); // Sunday
  expect(presetPeriod("today", now)).toEqual({ start_date: "2026-03-01", end_date: "2026-03-01" });
  expect(presetPeriod("thisWeek", now).start_date).toBe("2026-02-23");
  expect(presetPeriod("thisMonth", now).start_date).toBe("2026-03-01");
  expect(presetPeriod("last7Days", now).start_date).toBe("2026-02-23");
  expect(presetPeriod("last30Days", now).start_date).toBe("2026-01-31");
});

test("a custom period is never backwards", () => {
  const period = { start_date: "2026-03-01", end_date: "2026-03-10" };
  expect(movePeriod(period, { start_date: "2026-03-20" })).toEqual({ start_date: "2026-03-20", end_date: "2026-03-20" });
  expect(movePeriod(period, { end_date: "2026-02-01" })).toEqual({ start_date: "2026-02-01", end_date: "2026-02-01" });
  expect(movePeriod(period, { end_date: "2026-03-05" }).start_date).toBe("2026-03-01");
});

test("negative days hang below the zero line", () => {
  const scale = chartScale([300, -100]);
  expect(scale.zero).toBe(25);
  expect(scale.bar(300)).toEqual({ bottom: "25%", height: "75%" });
  expect(scale.bar(-100)).toEqual({ bottom: "0%", height: "25%" });
  expect(chartScale([0, 0]).bar(0).height).toBe("0%");
});

test("the exported file keeps minus signs", () => {
  const day = { date: "2026-03-01", sales_revenue: "0.00", net_sales: "-50.00" } as unknown as DailyFinancialBreakdown;
  const [, row] = dailyCsv([day], ["h"]).split("\n");
  expect(row.split(",").slice(0, 4)).toEqual(["2026-03-01", "0.00", "0.00", "-50.00"]);
  expect(row.split(",")).toHaveLength(11);
});
