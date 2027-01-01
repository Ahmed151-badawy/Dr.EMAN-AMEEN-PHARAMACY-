import React from "react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";

interface ReportPagerProps {
  page: number;
  pages: number;
  count: number;
  onChange: (page: number) => void;
}

export const ReportPager: React.FC<ReportPagerProps> = ({ page, pages, count, onChange }) => {
  const { t } = useI18n();
  if (pages <= 1) return null;
  return (
    <div className="row row-wrap row-between small muted">
      <span>{t("controlled_reports.pageOf", { page, pages, count })}</span>
      <div className="row">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          {t("medicines.prev")}
        </Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          {t("medicines.next")}
        </Button>
      </div>
    </div>
  );
};
