import React, { useState } from "react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";

interface PagerProps {
  text: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export const Pager: React.FC<PagerProps> = ({ text, hasPrevious, hasNext, onPrevious, onNext }) => {
  const { t } = useI18n();
  return (
    <div className="row row-wrap row-between muted med-pager">
      <span>{text}</span>
      <div className="row">
        <Button size="sm" variant="outline" disabled={!hasPrevious} onClick={onPrevious}>
          {t("medicines.prev")}
        </Button>
        <Button size="sm" variant="outline" disabled={!hasNext} onClick={onNext}>
          {t("medicines.next")}
        </Button>
      </div>
    </div>
  );
};

const ROWS = 50;

/** Pages for lists the server sends whole */
export function usePages<T>(all: T[]) {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  const current = Math.min(page, Math.max(0, Math.ceil(all.length / ROWS) - 1));
  const from = current * ROWS;
  const rows = all.slice(from, from + ROWS);
  const pager = all.length > ROWS && (
    <Pager
      text={t("medicines.list.range", { from: from + 1, to: from + rows.length, total: all.length })}
      hasPrevious={current > 0}
      hasNext={from + ROWS < all.length}
      onPrevious={() => setPage(current - 1)}
      onNext={() => setPage(current + 1)}
    />
  );
  return { rows, pager };
}
