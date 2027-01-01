import { isoDay } from "./shared/isoDay";

export const PRESETS = ["today", "thisWeek", "thisMonth", "last7Days", "last30Days", "custom"] as const;
export type Preset = (typeof PRESETS)[number];

export interface Period {
  start_date: string;
  end_date: string;
}

/** First and last day of a ready-made period, both included. Weeks start on Monday. */
export function presetPeriod(preset: Exclude<Preset, "custom">, now = new Date()): Period {
  const start = new Date(now);
  if (preset === "thisWeek") start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  if (preset === "thisMonth") start.setDate(1);
  if (preset === "last7Days") start.setDate(now.getDate() - 6);
  if (preset === "last30Days") start.setDate(now.getDate() - 29);
  return { start_date: isoDay(start), end_date: isoDay(now) };
}

/** Moving one end past the other moves both, so the period is never backwards. */
export function movePeriod(period: Period, change: Partial<Period>): Period {
  const next = { ...period, ...change };
  if (next.start_date <= next.end_date) return next;
  const day = change.start_date ?? next.end_date;
  return { start_date: day, end_date: day };
}
