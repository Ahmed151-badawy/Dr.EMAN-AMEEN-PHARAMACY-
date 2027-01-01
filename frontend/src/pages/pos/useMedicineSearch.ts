import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { useToast } from "../../context/ToastContext";
import { ApiError } from "../../services/api/client";
import { medicinesApi } from "../../services/api/medicines";
import type { Medicine, MedicinePackageUnit } from "../../types";

/** Returns false when the medicine was not accepted, so the typed text stays. */
export type AddMedicine = (medicine: Medicine, unit?: MedicinePackageUnit | null) => boolean;

export function useMedicineSearch(onAdd: AddMedicine) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [highlighted, setHighlighted] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const { data: results, isLoading } = useQuery({
    queryKey: ["pos", "medicines", term],
    queryFn: () => medicinesApi.list({ query: term, limit: 15 }),
    enabled: term.length > 0,
  });
  const { data: shelf, isLoading: isLoadingShelf } = useQuery({
    queryKey: ["pos", "quickAccessMedicines"],
    queryFn: () => medicinesApi.list({ limit: 10 }),
    enabled: !term,
  });

  useEffect(() => setHighlighted(0), [results]);

  const add: AddMedicine = (medicine, unit) => {
    if (!onAdd(medicine, unit)) return false;
    setText("");
    setTerm("");
    return true;
  };
  const addWithMessage: AddMedicine = (medicine, unit) => {
    const added = add(medicine, unit);
    if (added) success(t("pos.itemAdded", { medicine: medicine.name }));
    return added;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = text.trim();
    if (!query) return;

    try {
      const scan = await medicinesApi.scanBarcode(query);
      addWithMessage({ ...scan.medicine, sellable_stock: scan.sellable_stock }, scan.matched_unit);
      return;
    } catch {
      // Not a barcode: treat it as a name
    }
    try {
      // The list on screen may still belong to what was typed a moment ago
      const matches = term === query && results ? results : await medicinesApi.list({ query, limit: 15 });
      const match = (term === query && matches[highlighted]) || matches[0];
      if (match) addWithMessage(match);
      else error(t("pos.noMedicineFound", { query }));
    } catch (reason) {
      error(reason instanceof ApiError ? reason.message : t("common.somethingWentWrong"));
    }
  };

  const moveHighlight = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    if (results?.length) setHighlighted((i) => Math.min(results.length - 1, Math.max(0, i + step)));
  };

  return { text, setText, term, results, isLoading, shelf, isLoadingShelf, highlighted, setHighlighted, add, submit, moveHighlight };
}
