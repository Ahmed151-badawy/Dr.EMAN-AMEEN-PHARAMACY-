import React, { ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";

interface ListStateProps {
  query: { isLoading: boolean; error: Error | null; refetch: () => unknown };
  isEmpty?: boolean;
  emptyText?: string;
  emptyIcon?: ReactNode;
  children: ReactNode;
}

/** Shows the content once it is there, and otherwise why it is not. */
export const ListState: React.FC<ListStateProps> = ({ query, isEmpty, emptyText, emptyIcon, children }) => {
  const { t } = useI18n();
  if (query.isLoading) {
    return (
      <div className="stack-sm" role="status" aria-label={t("common.loading")}>
        <Skeleton height="50px" />
        <Skeleton height="50px" />
        <Skeleton height="50px" />
      </div>
    );
  }
  if (query.error) {
    return (
      <div className="notice notice-danger row-between row-wrap" role="alert">
        <span>{query.error.message}</span>
        <Button size="sm" variant="outline" onClick={() => query.refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  if (isEmpty) {
    return (
      <div className="empty">
        {emptyIcon}
        <div>{emptyText}</div>
      </div>
    );
  }
  return <>{children}</>;
};
