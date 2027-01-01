import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/i18nContext";
import { systemApi } from "../../services/api/system";
import { dateTime } from "../../lib/format";

/** Shown to managers on every screen until the nightly backup works again. */
export const BackupNotice: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useI18n();
  const manager = user?.role === "admin" || user?.role === "pharmacist";
  const { data } = useQuery({
    queryKey: ["system", "backup"],
    queryFn: systemApi.backupStatus,
    enabled: manager,
    refetchInterval: 30 * 60 * 1000,
  });
  if (!manager || !data) return null;
  if (!data.ok) {
    return (
      <p className="notice notice-danger shell-notice" role="alert">
        {data.last_success_at ? t("system.backupOld", { time: dateTime(data.last_success_at, language) }) : t("system.backupNone")}
      </p>
    );
  }
  return data.second_copy_ok ? null : <p className="notice notice-warning shell-notice">{t("system.noSecondCopy")}</p>;
};
