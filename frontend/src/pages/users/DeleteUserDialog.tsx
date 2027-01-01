import React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import type { User } from "../../types";
import { useDeleteUser } from "./useUserActions";

export const DeleteUserDialog: React.FC<{ user: User; onClose: () => void }> = ({ user, onClose }) => {
  const { t } = useI18n();
  const remove = useDeleteUser(onClose);
  const close = () => !remove.isPending && onClose();
  return (
    <Modal
      title={t("users.deleteConfirmTitle")}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={remove.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={() => remove.mutate(user.id)}
            isLoading={remove.isPending}
            leftIcon={<Trash2 size={16} />}
          >
            {t("users.deleteConfirmButton")}
          </Button>
        </>
      }
    >
      <p>{t("users.deleteConfirmDesc", { name: user.full_name, username: user.username })}</p>
    </Modal>
  );
};
