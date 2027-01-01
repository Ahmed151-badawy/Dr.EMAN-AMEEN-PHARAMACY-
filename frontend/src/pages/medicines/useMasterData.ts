import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { medicinesApi } from "../../services/api/medicines";

/** Families, dosage forms, ingredients and categories. Cached, so any part of the screen may call it. */
export function useMasterData() {
  const families = useQuery({
    queryKey: ["medicines", "drugFamilies"],
    queryFn: () => medicinesApi.getDrugFamilies(true),
  }).data;
  const dosageForms = useQuery({
    queryKey: ["medicines", "dosageForms"],
    queryFn: () => medicinesApi.getDosageForms(true),
  }).data;
  const ingredients = useQuery({
    queryKey: ["medicines", "activeIngredients"],
    queryFn: () => medicinesApi.getActiveIngredients(undefined, true),
  }).data;
  const categories = useQuery({
    queryKey: ["medicines", "categories"],
    queryFn: () => medicinesApi.getCategories(true),
  }).data;

  const dosageCategories = useMemo(
    () => [...new Set((dosageForms ?? []).flatMap((df) => (df.category ? [df.category] : [])))].sort(),
    [dosageForms]
  );

  return {
    families: families ?? [],
    dosageForms: dosageForms ?? [],
    dosageCategories,
    ingredients: ingredients ?? [],
    categories: categories ?? [],
  };
}
