import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { notificationsApi } from "../../services/api/notifications";
import type { NotificationSeverity, NotificationType } from "../../types";

export interface NotificationView {
  tab: "active" | "unread" | "all" | "resolved";
  severity: NotificationSeverity | "all";
  type: NotificationType | "all";
}

const RESOLVED = { active: false, resolved: true, unread: undefined, all: undefined };

export function useNotifications({ tab, severity, type }: NotificationView) {
  const { t } = useI18n();
  const toast = useToast();
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: ["notifications"] });
  const onError = (e: Error) => toast.error(e.message || t("common.somethingWentWrong"));

  const list = useQuery({
    queryKey: ["notifications", "center", tab, severity, type],
    queryFn: () =>
      notificationsApi.list({
        resolved: RESOLVED[tab],
        unread: tab === "unread" ? true : undefined,
        severity: severity === "all" ? undefined : severity,
        type: type === "all" ? undefined : type,
        limit: 100,
      }),
  });
  const unread = useQuery({
    queryKey: ["notifications", "unreadSummary"],
    queryFn: () => notificationsApi.list({ unread: true, limit: 200 }),
  });

  const markRead = useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh, onError });
  const markAllRead = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      toast.success(t("notifications.readAllSuccess"));
      refresh();
    },
    onError,
  });
  const runChecks = useMutation({
    mutationFn: notificationsApi.runChecks,
    onSuccess: ({ created, resolved }) => {
      toast.success(t("notifications.checksDone", { created, resolved }));
      refresh();
      queries.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError,
  });

  return { list, unreadCount: unread.data?.length ?? 0, markRead, markAllRead, runChecks };
}
