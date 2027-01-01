import { Medicine } from "../../types";
import { useI18n } from "../../i18n/i18nContext";

export type Translate = ReturnType<typeof useI18n>["t"];

export const SCHEDULES = ["schedule_1", "schedule_2", "schedule_3", "unscheduled_controlled"] as const;

export const localName = (item: { name_en: string; name_ar: string }, isArabic: boolean) =>
  isArabic ? item.name_ar : item.name_en;

/** Both languages, the reader's own first: "قرص (Tablet)" */
export const bothNames = (item: { name_en: string; name_ar: string }, isArabic: boolean) =>
  isArabic ? `${item.name_ar} (${item.name_en})` : `${item.name_en} (${item.name_ar})`;

export const ingredientName = (item: { name_en: string; name_ar?: string | null }) =>
  item.name_ar ? `${item.name_en} (${item.name_ar})` : item.name_en;

export const tradeNames = (med: Medicine, isArabic: boolean) =>
  isArabic && med.name_ar ? { main: med.name_ar, other: med.name } : { main: med.name, other: med.name_ar };

/** Text for a code the server sent, or the code itself when no text exists for it */
export const textOr = (t: Translate, key: string, fallback: string) => {
  const text = t(key);
  return text === key ? fallback : text;
};
