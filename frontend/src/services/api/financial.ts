import { apiRequest } from "./client";
import {
  DailyFinancialBreakdown,
  Expense,
  ExpenseCategory,
  ExpenseCategoryBreakdown,
  FinancialPeriodComparison,
  FinancialSummary as FinancialSummaryBase,
  SupplierPayment,
  FinancialPaymentMethod,
} from "../../types";

export interface FinancialSummary extends FinancialSummaryBase {
  /** Received from insurance companies in the period */
  insurance_payments: number;
  /** Claims refused or paid short; already taken off the net profit */
  insurance_shortfall: number;
  /** Paid back in cash to customers the pharmacy owed */
  customer_payouts: number;
  /** Claims the insurance companies have not paid yet, as of now */
  insurance_receivables: number;
}

export interface ExpenseCreatePayload {
  client_request_id?: string;
  category_id: string;
  amount: number;
  expense_date: string;
  payment_method: FinancialPaymentMethod;
  description: string;
  notes?: string | null;
}

export interface ExpenseUpdatePayload {
  category_id?: string;
  amount?: number;
  expense_date?: string;
  payment_method?: FinancialPaymentMethod;
  description?: string;
  notes?: string | null;
}

export interface ExpenseCategoryCreatePayload {
  name: string;
  name_ar: string;
  description?: string | null;
}

export interface ExpenseCategoryUpdatePayload {
  name?: string;
  name_ar?: string;
  description?: string | null;
  is_active?: boolean;
}

export interface SupplierPaymentCreatePayload {
  client_request_id?: string;
  supplier_id: string;
  purchase_id?: string | null;
  amount: number;
  payment_date: string;
  payment_method: FinancialPaymentMethod;
  reference_number?: string | null;
  notes?: string | null;
}

export interface FinancialDateFilters {
  start_date?: string;
  end_date?: string;
}

export interface ExpenseFilters extends FinancialDateFilters {
  category_id?: string;
  payment_method?: FinancialPaymentMethod;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface SupplierPaymentFilters extends FinancialDateFilters {
  supplier_id?: string;
  purchase_id?: string;
  limit?: number;
  offset?: number;
}

export const financialApi = {
  getSummary: async (filters: FinancialDateFilters = {}): Promise<FinancialSummary> => {
    return apiRequest<FinancialSummary>("/financial/summary", {
      params: filters as Record<string, any>,
    });
  },

  getDailyBreakdown: async (filters: FinancialDateFilters = {}): Promise<DailyFinancialBreakdown[]> => {
    return apiRequest<DailyFinancialBreakdown[]>("/financial/daily", {
      params: filters as Record<string, any>,
    });
  },

  /** The period against the one of the same length right before it. */
  getPeriodComparison: async (filters: FinancialDateFilters = {}): Promise<FinancialPeriodComparison> => {
    return apiRequest<FinancialPeriodComparison>("/financial/comparison", {
      params: filters as Record<string, any>,
    });
  },

  getExpenseBreakdown: async (filters: FinancialDateFilters = {}): Promise<ExpenseCategoryBreakdown[]> => {
    return apiRequest<ExpenseCategoryBreakdown[]>("/financial/expense-breakdown", {
      params: filters as Record<string, any>,
    });
  },

  listCategories: async (activeOnly: boolean = true): Promise<ExpenseCategory[]> => {
    return apiRequest<ExpenseCategory[]>("/financial/expense-categories", {
      params: { active_only: activeOnly },
    });
  },

  createCategory: async (payload: ExpenseCategoryCreatePayload): Promise<ExpenseCategory> => {
    return apiRequest<ExpenseCategory>("/financial/expense-categories", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCategory: async (id: string, payload: ExpenseCategoryUpdatePayload): Promise<ExpenseCategory> => {
    return apiRequest<ExpenseCategory>(`/financial/expense-categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listExpenses: async (filters: ExpenseFilters = {}): Promise<Expense[]> => {
    return apiRequest<Expense[]>("/financial/expenses", {
      params: filters as Record<string, any>,
    });
  },

  createExpense: async (payload: ExpenseCreatePayload): Promise<Expense> => {
    return apiRequest<Expense>("/financial/expenses", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateExpense: async (id: string, payload: ExpenseUpdatePayload): Promise<Expense> => {
    return apiRequest<Expense>(`/financial/expenses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteExpense: async (id: string): Promise<void> => {
    return apiRequest<void>(`/financial/expenses/${id}`, {
      method: "DELETE",
    });
  },

  listSupplierPayments: async (filters: SupplierPaymentFilters = {}): Promise<SupplierPayment[]> => {
    return apiRequest<SupplierPayment[]>("/financial/supplier-payments", {
      params: filters as Record<string, any>,
    });
  },

  createSupplierPayment: async (payload: SupplierPaymentCreatePayload): Promise<SupplierPayment> => {
    return apiRequest<SupplierPayment>("/financial/supplier-payments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
