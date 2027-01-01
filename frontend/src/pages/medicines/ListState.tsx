import React, { ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";

interface ListStateProps {
  query: { isLoading: boolean; isError: boolean; error: Error | null; refetch: () => unknown };
  isEmpty: boolean;
  emptyIcon: ReactNode;
  emptyText: string;
  children: ReactNode;
}

/** Loading, failed and empty states around a table, so a failed request never looks like an empty list */
export const ListState: React.FC<ListStateProps> = ({ query, isEmpty, emptyIcon, emptyText, children }) => {
  const { t } = useI18n();
  if (query.isLoading) {
    return (
      <div className="stack-sm">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} height="50px" />
        ))}
      </div>
    );
  }
  if (query.isError && isEmpty) {
    return (
      <div className="notice notice-danger" role="alert">
        <span className="grow">{query.error?.message || t("common.somethingWentWrong")}</span>
        <Button size="sm" variant="outline" onClick={() => query.refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  if (isEmpty) {
    return (
      <div className="empty med-empty">
        {emptyIcon}
        <div>{emptyText}</div>
      </div>
    );
  }
  return <>{children}</>;
};
