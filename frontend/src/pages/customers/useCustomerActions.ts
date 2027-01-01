import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import { creditApi } from "../../services/api/credit";
import { CustomerCreatePayload, customersApi } from "../../services/api/customers";
import type { Customer, CustomerCreditAccountUpdatePayload, CustomerPaymentCreatePayload } from "../../types";

function useRefresh(...areas: string[]) {
  const queryClient = useQueryClient();
  return () => areas.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
}

/** Creates a customer, or changes the one with this id. */
export function useSaveCustomer(id: string | undefined, onSaved: (customer: Customer) => void) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const refresh = useRefresh("customers");
  return useMutation({
    mutationFn: (data: CustomerCreatePayload) => (id ? customersApi.update(id, data) : customersApi.create(data)),
    onSuccess: (customer) => {
      success(t("customers.saveSuccess"));
      refresh();
      onSaved(customer);
    },
    onError: (e) => error("status" in e && e.status === 400 ? t("customers.duplicatePhoneError") : e.message),
  });
}

export function useRecordPayment(customerId: string, onSaved: () => void) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const refresh = useRefresh("customers", "shifts", "dashboard", "financial");
  const mutation = useMutation({
    mutationFn: (payload: CustomerPaymentCreatePayload) => creditApi.recordCustomerPayment(customerId, payload),
    onSuccess: (payment) => {
      success(t("customers.paymentSuccess", { amount: money(payment.amount) }));
      refresh();
      onSaved();
    },
    onError: (e) => error(e.message),
  });
  return { ...mutation, refresh };
}

export function useUpdateCredit(customerId: string, onSaved: () => void) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const refresh = useRefresh("customers");
  return useMutation({
    mutationFn: (payload: CustomerCreditAccountUpdatePayload) => creditApi.updateCustomerCredit(customerId, payload),
    onSuccess: () => {
      success(t("customers.creditUpdateSuccess"));
      refresh();
      onSaved();
    },
    onError: (e) => error(e.message),
  });
}
