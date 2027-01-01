import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { WriteOffPayload, inventoryApi } from "../../services/api/inventory";
import { BatchCreatePayload, MedicineCreatePayload, medicinesApi } from "../../services/api/medicines";

/** A saved change: says so, refreshes what it touched, then closes its dialog */
function useSaved<T>(action: (input: T) => Promise<unknown>, textKey: string, refresh: string[], onDone: () => void) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      success(t(textKey));
      onDone();
      refresh.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
    },
    onError: (err: Error) => error(err.message || t("common.somethingWentWrong")),
  });
}

const STOCK = ["medicines", "inventory", "dashboard"];

export const useSaveMedicine = (id: string | undefined, onDone: () => void) =>
  useSaved(
    (data: MedicineCreatePayload) => (id ? medicinesApi.update(id, data) : medicinesApi.create(data)),
    "medicines.saveSuccess",
    ["medicines", "dashboard"],
    onDone
  );

export const useDeactivate = (onDone: () => void) =>
  useSaved((id: string) => medicinesApi.delete(id), "medicines.deleteSuccess", ["medicines", "dashboard"], onDone);

export const useAddBatch = (medicineId: string, onDone: () => void) =>
  useSaved((data: BatchCreatePayload) => medicinesApi.addBatch(medicineId, data), "medicines.addBatchSuccess", STOCK, onDone);

export const useWriteOff = (onDone: () => void) =>
  useSaved((data: WriteOffPayload) => inventoryApi.writeOff(data), "medicines.writeOffSuccess", STOCK, onDone);
