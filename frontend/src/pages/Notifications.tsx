import React, { useState } from "react";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/i18nContext";
import type { Notification } from "../types";
import { NotificationDialog } from "./notifications/NotificationDialog";
import { NotificationFilterBar } from "./notifications/NotificationFilterBar";
import { NotificationRow } from "./notifications/NotificationRow";
import { NotificationView, useNotifications } from "./notifications/useNotifications";
import { ListState } from "./sales/ListState";
import "./notifications/notifications.css";

interface NotificationsProps {
  onNavigateToMedicine?: (medicineId: string) => void;
}

export const Notifications: React.FC<NotificationsProps> = ({ onNavigateToMedicine }) => {
  const { t } = useI18n();
  const { user } = useAuth();
  const [view, setView] = useState<NotificationView>({ tab: "active", severity: "all", type: "all" });
  const [selected, setSelected] = useState<Notification | null>(null);
  const { list, unreadCount, markRead, markAllRead, runChecks } = useNotifications(view);
  const canRunChecks = user?.role === "admin" || user?.role === "inventory_manager";

  return (
    <div className="page">
      <PageHeader
        icon={<Bell size={28} />}
        title={
          <>
            {t("notifications.title")}
            {unreadCount > 0 && <span className="unread-count">{unreadCount}</span>}
          </>
        }
        subtitle={t("notifications.subtitle")}
      >
        {unreadCount > 0 && (
          <Button variant="outline" onClick={() => markAllRead.mutate()} isLoading={markAllRead.isPending} leftIcon={<CheckCheck size={16} />}>
            {t("notifications.markAllRead")}
          </Button>
        )}
        {canRunChecks && (
          <Button onClick={() => runChecks.mutate()} isLoading={runChecks.isPending} leftIcon={<RefreshCw size={16} />}>
            {t("notifications.runChecks")}
          </Button>
        )}
      </PageHeader>

      <section className="card-flat stack">
        <NotificationFilterBar view={view} onChange={setView} />
        <ListState
          query={list}
          isEmpty={list.data?.length === 0}
          emptyIcon={<Bell size={44} color="var(--color-border)" />}
          emptyText={view.tab === "active" ? t("notifications.emptyActive") : t("notifications.emptyAll")}
        >
          <div className="stack-sm">
            {list.data?.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                isMarking={markRead.isPending}
                onMarkRead={() => markRead.mutate(item.id)}
                onOpen={() => setSelected(item)}
              />
            ))}
          </div>
        </ListState>
      </section>

      {selected && (
        <NotificationDialog item={selected} onClose={() => setSelected(null)} onOpenMedicine={onNavigateToMedicine} />
      )}
    </div>
  );
};
