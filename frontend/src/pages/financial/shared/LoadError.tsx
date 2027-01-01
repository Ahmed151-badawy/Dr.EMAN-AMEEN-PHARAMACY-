import React from "react";
import { useI18n } from "../../../i18n/i18nContext";
import { Button } from "../../../components/ui/Button";

export const LoadError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => {
  const { t } = useI18n();
  return (
    <div className="notice notice-danger row-between" role="alert">
      <span>{t("common.somethingWentWrong")}</span>
      <Button size="sm" variant="outline" onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </div>
  );
};
