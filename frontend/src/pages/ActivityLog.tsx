import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { PageHeader } from "../components/ui/PageHeader";
import { systemApi } from "../services/api/system";
import { dateTime } from "../lib/format";

const PAGE = 50;

const show = (value: unknown): string =>
  value === null || value === undefined || value === "" ? "-" : Array.isArray(value) ? value.join(", ") : String(value);

/** [old, new] pairs are changes; anything else is a plain value */
const describe = (field: string, value: unknown): string =>
  Array.isArray(value) && value.length === 2 && field !== "lines" ? `${field}: ${show(value[0])} → ${show(value[1])}` : `${field}: ${show(value)}`;

export const ActivityLog: React.FC = () => {
  const { t, language } = useI18n();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const log = useQuery({
    queryKey: ["audit", from, to, page],
    queryFn: () => systemApi.audit({ from_date: from || undefined, to_date: to || undefined, limit: PAGE, offset: page * PAGE }),
  });
  const action = (name: string) => {
    const text = t(`audit.${name}`);
    return text === `audit.${name}` ? name : text;
  };

  return (
    <div className="page">
      <PageHeader icon={<History size={28} />} title={t("audit.title")} subtitle={t("audit.subtitle")} />
      <div className="card-flat grid">
        <Field label={t("audit.from")}><input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></Field>
        <Field label={t("audit.to")}><input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></Field>
      </div>
      {log.error && <p className="notice notice-danger">{log.error.message}</p>}
      <section className="card-flat card-flush">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("common.date")}</th>
                <th>{t("audit.who")}</th>
                <th>{t("audit.what")}</th>
                <th>{t("audit.item")}</th>
                <th>{t("audit.details")}</th>
              </tr>
            </thead>
            <tbody>
              {log.data?.map((e) => (
                <tr key={e.id}>
                  <td className="num">{dateTime(e.created_at, language)}</td>
                  <td>{e.user_name ?? "-"}</td>
                  <td className="strong">{action(e.action)}</td>
                  <td>{e.label || "-"}</td>
                  <td className="small" dir="auto">{Object.entries(e.changes).map(([k, v]) => <div key={k}>{describe(k, v)}</div>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {log.data?.length === 0 && <p className="empty">{t("common.noResults")}</p>}
      </section>
      <div className="row row-end">
        <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("shifts.newer")}</Button>
        <Button size="sm" variant="outline" disabled={(log.data?.length ?? 0) < PAGE} onClick={() => setPage(page + 1)}>{t("shifts.older")}</Button>
      </div>
    </div>
  );
};
