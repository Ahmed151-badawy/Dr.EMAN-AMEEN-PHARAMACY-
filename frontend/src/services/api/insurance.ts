import { apiRequest } from "./client";

export type ClaimStatus = "pending" | "submitted" | "paid" | "rejected";

export interface InsuranceCompany {
  id: string;
  name: string;
  is_active: boolean;
}

export interface InsuranceClaim {
  id: string;
  sale_id: string;
  sold_at: string;
  company_id: string;
  company_name: string;
  member_number: string;
  approval_number: string | null;
  amount_covered: string;
  amount_paid: string;
  status: ClaimStatus;
  paid_on: string | null;
  notes: string | null;
}

const send = <T>(method: string, url: string, body: unknown) => apiRequest<T>(url, { method, body: JSON.stringify(body) });

export const insuranceApi = {
  companies: (active_only = true) => apiRequest<InsuranceCompany[]>("/insurance/companies", { params: { active_only } }),
  addCompany: (name: string) => send<InsuranceCompany>("POST", "/insurance/companies", { name }),
  editCompany: (c: InsuranceCompany) => send<InsuranceCompany>("PATCH", `/insurance/companies/${c.id}`, { name: c.name, is_active: c.is_active }),
  claims: (params: { status?: ClaimStatus; company_id?: string; limit?: number; offset?: number } = {}) =>
    apiRequest<InsuranceClaim[]>("/insurance/claims", { params }),
  updateClaim: (id: string, body: { status: ClaimStatus; amount_paid?: string; paid_on?: string; notes?: string }) =>
    send<InsuranceClaim>("PATCH", `/insurance/claims/${id}`, body),
};
