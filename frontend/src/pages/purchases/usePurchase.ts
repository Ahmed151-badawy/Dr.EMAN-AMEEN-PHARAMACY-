import { useQuery } from "@tanstack/react-query";
import { purchasesApi } from "../../services/api/purchases";

/** Everything that changes when goods arrive or an order is closed */
export const STOCK_AND_MONEY = ["purchases", "suppliers", "medicines", "inventory", "financial", "dashboard"];

export const usePurchase = (id: string) =>
  useQuery({ queryKey: ["purchases", "detail", id], queryFn: () => purchasesApi.get(id) });
