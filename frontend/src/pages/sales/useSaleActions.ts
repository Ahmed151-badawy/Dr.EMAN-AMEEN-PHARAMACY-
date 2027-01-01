import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { salesApi, SaleReturnPayload } from "../../services/api/sales";

const AFFECTED = ["sales", "medicines", "customers", "dashboard", "shifts", "financial", "inventory", "insurance"];

function useRefresh() {
  const queryClient = useQueryClient();
  return () => AFFECTED.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
}

export function useReturnItem() {
  const { error } = useToast();
  const refresh = useRefresh();
  const mutation = useMutation({
    mutationFn: (payload: SaleReturnPayload) => salesApi.createReturn(payload),
    onSuccess: refresh,
    onError: (e) => error(e.message),
  });
  return { ...mutation, refresh };
}

export function useCancelSale(onDone: () => void) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => salesApi.cancel(id, reason),
    onSuccess: () => {
      success(t("sales.cancelDone"));
      onDone();
    },
    onError: (e) => error(e.message),
    // After a lost connection the sale may have been cancelled all the same
    onSettled: refresh,
  });
}
