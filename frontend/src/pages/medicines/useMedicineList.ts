import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MedicineFilters, medicinesApi } from "../../services/api/medicines";

export const PAGE_SIZE = 25;

export interface ListFilters {
  productType: string;
  categoryId: string;
  subcategoryId: string;
  familyId: string;
  dosageFormId: string;
  ingredientId: string;
  stock: string;
  prescription: string;
  controlled: string;
  schedule: string;
}

const NO_FILTERS: ListFilters = {
  productType: "all",
  categoryId: "",
  subcategoryId: "",
  familyId: "",
  dosageFormId: "",
  ingredientId: "",
  stock: "all",
  prescription: "all",
  controlled: "all",
  schedule: "",
};

const yesNo = (value: string, yes: string, no: string) => (value === yes ? true : value === no ? false : undefined);

const toRequest = (f: ListFilters, q: string, offset: number): MedicineFilters => ({
  q: q || undefined,
  product_type: f.productType !== "all" ? f.productType : undefined,
  category_id: f.categoryId || undefined,
  subcategory_id: f.subcategoryId || undefined,
  family_id: f.familyId || undefined,
  dosage_form_id: f.dosageFormId || undefined,
  active_ingredient_id: f.ingredientId || undefined,
  stock_status: f.stock !== "all" ? f.stock : undefined,
  requires_prescription: yesNo(f.prescription, "rx", "otc"),
  is_controlled: yesNo(f.controlled, "controlled", "ordinary"),
  controlled_schedule: f.schedule || undefined,
  // One row more than shown tells whether a next page exists
  limit: PAGE_SIZE + 1,
  offset,
});

export function useMedicineList(initialSearch: string | undefined, enabled: boolean) {
  const [search, setSearch] = useState(initialSearch ?? "");
  const [appliedSearch, setAppliedSearch] = useState(initialSearch ?? "");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [offset, setOffset] = useState(0);

  const start = (text: string) => {
    setSearch(text);
    setAppliedSearch(text.trim());
    setFilters(NO_FILTERS);
    setOffset(0);
  };

  // A product opened from elsewhere must not stay hidden behind older filters
  useEffect(() => start(initialSearch ?? ""), [initialSearch]);

  useEffect(() => {
    if (search.trim() === appliedSearch) return;
    const timer = setTimeout(() => {
      setAppliedSearch(search.trim());
      setOffset(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, appliedSearch]);

  const setFilter = (key: keyof ListFilters, value: string) => {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "categoryId" ? { subcategoryId: "" } : {}),
      ...(key === "controlled" && value !== "controlled" ? { schedule: "" } : {}),
    }));
    setOffset(0);
  };

  const query = useQuery({
    queryKey: ["medicines", "list", appliedSearch, filters, offset],
    queryFn: () => medicinesApi.list(toRequest(filters, appliedSearch, offset)),
    enabled,
  });

  const keys = Object.keys(NO_FILTERS) as Array<keyof ListFilters>;
  return {
    search,
    setSearch,
    filters,
    setFilter,
    isFiltered: !!search || keys.some((k) => filters[k] !== NO_FILTERS[k]),
    reset: () => start(""),
    query,
    rows: query.data?.slice(0, PAGE_SIZE),
    offset,
    hasNext: (query.data?.length ?? 0) > PAGE_SIZE,
    previous: () => setOffset((o) => Math.max(0, o - PAGE_SIZE)),
    next: () => setOffset((o) => o + PAGE_SIZE),
  };
}

export type MedicineList = ReturnType<typeof useMedicineList>;
