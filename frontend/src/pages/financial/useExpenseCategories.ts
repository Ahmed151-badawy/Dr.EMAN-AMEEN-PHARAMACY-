import { useQuery } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { financialApi } from "../../services/api/financial";

export function useExpenseCategories() {
  const { language } = useI18n();
  const query = useQuery({ queryKey: ["financial", "categories"], queryFn: () => financialApi.listCategories(false) });
  return {
    categories: query.data ?? [],
    query,
    nameOf: (c: { name: string; name_ar: string }) => (language === "ar" ? c.name_ar : c.name),
  };
}
