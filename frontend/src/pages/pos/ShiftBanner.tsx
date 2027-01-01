import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { shiftsApi } from "../../services/api/shifts";
import { href } from "../../lib/router";

export const ShiftBanner: React.FC = () => {
  const { t } = useI18n();
  const { data: shift } = useQuery({ queryKey: ["shifts", "current"], queryFn: shiftsApi.current });
  if (shift !== null) return null;
  return (
    <div className="notice notice-warning row-wrap" role="status">
      <Clock size={18} />
      <span className="grow">{t("pos.noShift")}</span>
      <a className="strong" href={href("shifts")}>
        {t("pos.openShift")}
      </a>
    </div>
  );
};
