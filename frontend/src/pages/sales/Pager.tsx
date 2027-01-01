import React from "react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import type { usePaged } from "./usePaged";

export const Pager: React.FC<ReturnType<typeof usePaged>["pager"]> = ({ from, to, hasPrevious, hasNext, busy, onMove }) => {
  const { t } = useI18n();
  if (to < from && !hasPrevious) return null;
  return (
    <div className="row row-wrap row-between small muted">
      <span>{to < from ? t("sales.emptyPage") : t("sales.range", { from, to })}</span>
      <div className="row">
        <Button size="sm" variant="outline" disabled={busy || !hasPrevious} onClick={() => onMove(-1)}>
          {t("medicines.prev")}
        </Button>
        <Button size="sm" variant="outline" disabled={busy || !hasNext} onClick={() => onMove(1)}>
          {t("medicines.next")}
        </Button>
      </div>
    </div>
  );
};
