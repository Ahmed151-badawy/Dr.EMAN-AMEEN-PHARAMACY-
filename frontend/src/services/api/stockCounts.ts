import { apiRequest } from "./client";

export interface StockCount {
  id: string;
  title: string;
  status: "open" | "posted" | "cancelled";
  created_by_name: string | null;
  created_at: string;
  posted_at: string | null;
  lines: number;
  lines_different: number;
  value_difference: string;
}

/** Quantities are in base units (tablets, not boxes). */
export interface StockCountLine {
  id: string;
  medicine_id: string;
  medicine_name: string;
  medicine_name_ar: string | null;
  base_unit_name: string;
  batch_id: string | null;
  batch_number: string | null;
  expiry_date: string;
  unit_cost: string;
  expected_quantity: number;
  counted_quantity: number;
  difference: number;
}

export type StockCountLineInput =
  | { batch_id: string; counted_quantity: number }
  | { medicine_id: string; batch_number?: string | null; expiry_date: string; unit_cost?: string; counted_quantity: number };

const post = (url: string, body: unknown = {}) => apiRequest<StockCount>(url, { method: "POST", body: JSON.stringify(body) });

export const stockCountsApi = {
  list: () => apiRequest<StockCount[]>("/stock-counts"),
  get: (id: string) => apiRequest<StockCount>(`/stock-counts/${id}`),
  start: (title: string) => post("/stock-counts", { title }),
  lines: (id: string, params: { q?: string; only_different?: boolean; limit?: number; offset?: number } = {}) =>
    apiRequest<StockCountLine[]>(`/stock-counts/${id}/lines`, { params }),
  saveLine: (id: string, line: StockCountLineInput) =>
    apiRequest<StockCountLine>(`/stock-counts/${id}/lines`, { method: "PUT", body: JSON.stringify(line) }),
  removeLine: (id: string, lineId: string) => apiRequest<void>(`/stock-counts/${id}/lines/${lineId}`, { method: "DELETE" }),
  post: (id: string) => post(`/stock-counts/${id}/post`),
  cancel: (id: string) => post(`/stock-counts/${id}/cancel`),
};
