import React, { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";

interface PanelProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  linkText: string;
  onOpen: () => void;
  children: ReactNode;
}

export const Panel: React.FC<PanelProps> = ({ icon, title, subtitle, linkText, onOpen, children }) => (
  <section className="card-flat panel">
    <div className="panel-head">
      <div>
        <h2>
          {icon}
          {title}
        </h2>
        <p>{subtitle}</p>
      </div>
      <button type="button" className="panel-link" onClick={onOpen}>
        {linkText}
        <ArrowUpRight size={15} />
      </button>
    </div>
    {children}
  </section>
);

interface QueryRowsProps<T> {
  query: { data?: T[]; isLoading: boolean; isError: boolean };
  /** Shown when there is nothing to list */
  empty: ReactNode;
  children: (row: T) => ReactNode;
}

export function QueryRows<T>({ query, empty, children }: QueryRowsProps<T>) {
  const { t } = useI18n();
  if (query.isLoading) {
    return (
      <div className="panel-rows" role="status" aria-label={t("common.loading")}>
        <Skeleton height="60px" />
        <Skeleton height="60px" />
        <Skeleton height="60px" />
      </div>
    );
  }
  if (query.isError) return <p className="panel-message text-danger" role="alert">{t("common.somethingWentWrong")}</p>;
  if (!query.data?.length) return <div className="panel-message">{empty}</div>;
  return <div className="panel-rows">{query.data.map(children)}</div>;
}
