import React from "react";
import { toArabic } from "../../services/api/arabicMessages";
import { CheckCircle2 } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import type { Notification } from "../../types";
import { AlertBadges, SeverityIcon } from "./AlertLabels";

interface NotificationRowProps {
  item: Notification;
  isMarking: boolean;
  onMarkRead: () => void;
  onOpen: () => void;
}

export const NotificationRow: React.FC<NotificationRowProps> = ({ item, isMarking, onMarkRead, onOpen }) => {
  const { t, language } = useI18n();
  return (
    <article className={`alert-row${item.is_read ? "" : " alert-row-unread"}`}>
      <SeverityIcon severity={item.severity} />
      <div className="grow stack-sm alert-text">
        <div className="alert-heading">
          <strong>{language === "ar" ? toArabic(item.title) : item.title}</strong>
          <AlertBadges item={item} />
          {item.is_resolved && <Badge variant="success">{t("notifications.resolvedAlert")}</Badge>}
        </div>
        <p>{language === "ar" ? toArabic(item.message) : item.message}</p>
        <time dateTime={item.created_at}>{dateTime(item.created_at, language)}</time>
      </div>
      <div className="alert-actions">
        {!item.is_read && (
          <Button size="sm" variant="outline" onClick={onMarkRead} isLoading={isMarking} leftIcon={<CheckCircle2 size={14} />}>
            {t("notifications.markRead")}
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={onOpen}>{t("common.viewDetails")}</Button>
      </div>
    </article>
  );
};
