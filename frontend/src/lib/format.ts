/** The API sends money as text ("12.50"); these accept both. */
export const num = (value: number | string | null | undefined): number => Number(value ?? 0) || 0;

/** "1,234.50" */
export const money = (value: number | string | null | undefined): string =>
  num(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Money added up in piastres, so 0.1 + 0.2 is 0.30 */
export const sumMoney = (values: Array<number | string | null | undefined>): number =>
  values.reduce<number>((total, v) => total + Math.round(num(v) * 100), 0) / 100;

export const dateTime = (value: string | null | undefined, language: string): string =>
  value
    ? new Date(value).toLocaleString(language === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short" })
    : "-";

/** Today in the pharmacy's own time zone as YYYY-MM-DD (toISOString would give the UTC day). */
export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
