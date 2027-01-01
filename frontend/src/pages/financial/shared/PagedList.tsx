import { ReactNode } from "react";
import { useI18n } from "../../../i18n/i18nContext";
import { Button } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { LoadError } from "./LoadError";
import { PagedRows } from "./usePagedQuery";

interface PagedListProps<T> {
  list: PagedRows<T>;
  empty: ReactNode;
  /** Text with {from} and {to} */
  rangeKey: string;
  children: (rows: T[]) => ReactNode;
}

export function PagedList<T>({ list, empty, rangeKey, children }: PagedListProps<T>) {
  const { t } = useI18n();
  if (list.isLoading) {
    return (
      <div className="stack-sm">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} height="50px" />
        ))}
      </div>
    );
  }
  if (list.isError) return <LoadError onRetry={list.retry} />;
  const { rows, offset } = list;
  return (
    <>
      {rows.length > 0 ? <div className="table-scroll">{children(rows)}</div> : <div className="empty">{empty}</div>}
      {(rows.length > 0 || offset > 0) && (
        <div className="row row-wrap row-between small muted">
          <span>{rows.length > 0 && t(rangeKey, { from: offset + 1, to: offset + rows.length })}</span>
          <div className="row">
            <Button size="sm" variant="outline" disabled={offset === 0} onClick={list.previous}>
              {t("medicines.prev")}
            </Button>
            <Button size="sm" variant="outline" disabled={!list.hasNext} onClick={list.next}>
              {t("medicines.next")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
