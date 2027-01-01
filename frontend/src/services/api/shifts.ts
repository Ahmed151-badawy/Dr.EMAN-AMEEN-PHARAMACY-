import { apiRequest } from "./client";

export interface ShiftTotals {
  cash_sales: string;
  card_sales: string;
  wallet_sales: string;
  credit_sales: string;
  cash_refunds: string;
  customer_payments: string;
  cash_in: string;
  cash_out: string;
  expected_cash: string;
}

export interface Shift {
  id: string;
  user_id: string | null;
  user_name: string | null;
  opened_at: string;
  closed_at: string | null;
  opening_cash: string;
  counted_cash: string | null;
  /** null for a cashier while the shift is open */
  expected_cash: string | null;
  difference: string | null;
  totals: ShiftTotals | null;
  notes: string | null;
  movements: Array<{ created_at: string; amount: string; reason: string }>;
}

const post = <T>(url: string, body: unknown) => apiRequest<T>(url, { method: "POST", body: JSON.stringify(body) });

export const shiftsApi = {
  current: () => apiRequest<Shift | null>("/shifts/current"),
  list: (params: { from_date?: string; to_date?: string; limit?: number; offset?: number } = {}) =>
    apiRequest<Shift[]>("/shifts", { params }),
  open: (opening_cash: string) => post<Shift>("/shifts/open", { opening_cash }),
  moveCash: (id: string, amount: string, reason: string, client_request_id: string) =>
    post<Shift>(`/shifts/${id}/cash`, { amount, reason, client_request_id }),
  close: (id: string, counted_cash: string, notes?: string) => post<Shift>(`/shifts/${id}/close`, { counted_cash, notes: notes || null }),
};
