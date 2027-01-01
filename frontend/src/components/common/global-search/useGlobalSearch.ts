import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../context/AuthContext";
import { customersApi } from "../../../services/api/customers";
import { medicinesApi } from "../../../services/api/medicines";
import type { Customer, Medicine } from "../../../types";
import { SearchPage, matchPages } from "./pages";

export type SearchResult =
  | { type: "page"; page: SearchPage }
  | { type: "medicine"; medicine: Medicine }
  | { type: "customer"; customer: Customer };

/**
 * Results always belong to the text in the box: pages match at once, medicines and customers
 * appear when the server has answered for exactly that text.
 */
export function useGlobalSearch() {
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState(0);
  const query = input.trim();
  const { user } = useAuth();
  const [asked, setAsked] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setAsked(query), 180);
    return () => clearTimeout(timer);
  }, [query]);

  const found = useQuery({
    queryKey: ["global-search", asked],
    queryFn: async () => {
      const [medicines, customers] = await Promise.all([
        medicinesApi.list({ q: asked, limit: 6 }).catch((): Medicine[] => []),
        customersApi.list({ q: asked, limit: 4 }).catch((): Customer[] => []),
      ]);
      return { medicines, customers };
    },
    enabled: asked !== "",
    gcTime: 0,
  });
  const answer = query !== "" && query === asked ? found.data : undefined;

  const results = useMemo<SearchResult[]>(
    () => [
      ...(user ? matchPages(query, user.role) : []).map((page) => ({ type: "page" as const, page })),
      ...(answer?.medicines ?? []).map((medicine) => ({ type: "medicine" as const, medicine })),
      ...(answer?.customers ?? []).map((customer) => ({ type: "customer" as const, customer })),
    ],
    [query, answer, user]
  );

  return {
    input,
    query,
    results,
    isSearching: query !== "" && !answer,
    selected,
    setInput: (text: string) => {
      setInput(text);
      setSelected(0);
    },
    move: (step: 1 | -1) =>
      setSelected((now) => (results.length ? (now + step + results.length) % results.length : 0)),
  };
}
