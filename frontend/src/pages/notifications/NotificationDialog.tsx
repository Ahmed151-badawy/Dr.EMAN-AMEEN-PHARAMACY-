import React from "react";
import { toArabic } from "../../services/api/arabicMessages";
import { ExternalLink } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import type { Notification } from "../../types";
import { AlertBadges, SeverityIcon } from "./AlertLabels";

interface NotificationDialogProps {
  item: Notification;
  onClose: () => void;
  onOpenMedicine?: (medicineId: string) => void;
}

export const NotificationDialog: React.FC<NotificationDialogProps> = ({ item, onClose, onOpenMedicine }) => {
  const { t, language } = useI18n();
  const medicineId = item.related_medicine_id;
  return (
    <Modal
      title={<span className="row"><SeverityIcon severity={item.severity} />{language === "ar" ? toArabic(item.title) : item.title}</span>}
      onClose={onClose}
      footer={
        <>
          {medicineId && onOpenMedicine && (
            <Button
              variant="outline"
              leftIcon={<ExternalLink size={16} />}
              onClick={() => {
                onClose();
                onOpenMedicine(medicineId);
              }}
            >
              {t("notifications.viewMedicine")}
            </Button>
          )}
          <Button onClick={onClose}>{t("common.close")}</Button>
        </>
      }
    >
      <div className="stack">
        <div className="row row-wrap"><AlertBadges item={item} /></div>
        <p className="alert-message">{language === "ar" ? toArabic(item.message) : item.message}</p>
        <div className="grid-2 small">
          <div>
            <span className="muted">{t("notifications.status")}: </span>
            <strong>{item.is_resolved ? t("notifications.resolvedAlert") : t("notifications.activeAlert")}</strong>
          </div>
          <div>
            <span className="muted">{t("notifications.timestamp")}: </span>
            <strong>{dateTime(item.created_at, language)}</strong>
          </div>
        </div>
      </div>
    </Modal>
  );
};
