import React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { Medicine } from "../../types";
import { useDeactivate } from "./useStockActions";

interface DeactivateDialogProps {
  medicine: Medicine;
  onClose: () => void;
  onDone: () => void;
}

export const DeactivateDialog: React.FC<DeactivateDialogProps> = ({ medicine, onClose, onDone }) => {
  const { t } = useI18n();
  const deactivate = useDeactivate(onDone);
  return (
    <Modal
      title={t("medicines.deleteMedicine")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            variant="danger"
            isLoading={deactivate.isPending}
            onClick={() => deactivate.mutate(medicine.id)}
            leftIcon={<Trash2 size={16} />}
          >
            {t("medicines.deleteMedicine")}
          </Button>
        </>
      }
    >
      <p>{t("medicines.deleteConfirm", { name: medicine.name })}</p>
    </Modal>
  );
};
