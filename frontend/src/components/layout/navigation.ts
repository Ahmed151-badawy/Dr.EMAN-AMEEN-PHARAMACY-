import type { UserRole } from "../../types";

export type NavItemKey =
  | "dashboard"
  | "pos"
  | "shifts"
  | "sales"
  | "medicines"
  | "inventory"
  | "stock_counts"
  | "purchases"
  | "suppliers"
  | "customers"
  | "insurance"
  | "financial"
  | "controlled_reports"
  | "alerts"
  | "forecasts"
  | "users"
  | "audit"
  | "settings";

/** Who may open each screen; null means everyone. The server checks again on every request. */
export const NAV_ROLES: Record<NavItemKey, UserRole[] | null> = {
  dashboard: null,
  pos: ["admin", "pharmacist", "cashier"],
  shifts: ["admin", "pharmacist", "cashier"],
  sales: null,
  medicines: null,
  inventory: null,
  stock_counts: ["admin", "pharmacist", "inventory_manager"],
  purchases: ["admin", "pharmacist", "inventory_manager"],
  suppliers: ["admin", "pharmacist", "inventory_manager"],
  customers: null,
  insurance: ["admin", "pharmacist"],
  financial: ["admin", "pharmacist"],
  controlled_reports: ["admin", "pharmacist"],
  alerts: null,
  forecasts: ["admin", "pharmacist", "inventory_manager"],
  users: ["admin"],
  audit: ["admin"],
  settings: null,
};
