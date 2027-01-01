import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { suppliersApi } from "../../services/api/suppliers";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Supplier } from "../../types";
import { useSave } from "../financial/shared/useSave";

export const ActivationDialog: React.FC<{ supplier: Supplier; onClose: () => void }> = ({ supplier, onClose }) => {
  const { t } = useI18n();
  const stop = supplier.is_active;
  const label = t(stop ? "suppliers.deactivate" : "suppliers.activate");
  const save = useSave({
    run: () => suppliersApi.update(supplier.id, { is_active: !stop }),
    message: t("suppliers.statusUpdated"),
    refresh: ["suppliers"],
    onSaved: onClose,
  });
  return (
    <Modal
      title={label}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant={stop ? "danger" : "primary"} isLoading={save.isPending} onClick={() => save.mutate(undefined)}>
            {label}
          </Button>
        </>
      }
    >
      <p>{t(stop ? "suppliers.deactivateConfirm" : "suppliers.activateConfirm", { name: supplier.name })}</p>
    </Modal>
  );
};
