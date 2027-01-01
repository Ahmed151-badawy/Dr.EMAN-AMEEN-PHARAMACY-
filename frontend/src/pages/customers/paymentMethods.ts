import type { CustomerPaymentMethod } from "../../types";

export const PAYMENT_METHOD_KEYS: Record<CustomerPaymentMethod, string> = {
  cash: "customers.payMethodCash",
  card: "customers.payMethodCard",
  wallet: "customers.payMethodWallet",
  bank_transfer: "customers.payMethodBankTransfer",
};
