import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { stockCountsApi } from "../services/api/stockCounts";
import { dateTime, money, num } from "../lib/format";
import { navigate } from "../lib/router";
import { CountSheet } from "./stock-counts/CountSheet";

export const COUNT_BADGE = { open: "badge-info", posted: "badge-success", cancelled: "badge-neutral" } as const;

export const StockCounts: React.FC<{ countId: string | null }> = ({ countId }) => {
  const { t, language } = useI18n();
  const queries = useQueryClient();
  const [title, setTitle] = useState<string | null>(null);
  const counts = useQuery({ queryKey: ["stock-counts", "list"], queryFn: stockCountsApi.list, enabled: !countId });
  const start = useMutation({
    mutationFn: () => stockCountsApi.start((title ?? "").trim()),
    onSuccess: (count) => {
      setTitle(null);
      queries.invalidateQueries({ queryKey: ["stock-counts"] });
      navigate("stock_counts", count.id);
    },
  });

  if (countId) return <CountSheet key={countId} countId={countId} />;

  return (
    <div className="page">
      <PageHeader icon={<ClipboardCheck size={28} />} title={t("stock_counts.title")} subtitle={t("stock_counts.subtitle")}>
        <Button onClick={() => setTitle("")}>{t("stock_counts.start")}</Button>
      </PageHeader>
      <p className="notice">{t("stock_counts.explain")}</p>

      <section className="card-flat card-flush">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("stock_counts.name")}</th>
                <th>{t("common.status")}</th>
                <th>{t("common.date")}</th>
                <th className="num">{t("stock_counts.lines")}</th>
                <th className="num">{t("stock_counts.different")}</th>
                <th className="num">{t("stock_counts.value")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {counts.data?.map((c) => (
                <tr key={c.id}>
                  <td className="strong">{c.title}</td>
                  <td><span className={`badge ${COUNT_BADGE[c.status]}`}>{t(`stock_counts.status_${c.status}`)}</span></td>
                  <td>{dateTime(c.created_at, language)}</td>
                  <td className="num">{c.lines}</td>
                  <td className="num">{c.lines_different}</td>
                  <td className={`num ${num(c.value_difference) < 0 ? "text-danger" : ""}`}>{money(c.value_difference)}</td>
                  <td><Button size="sm" variant="ghost" onClick={() => navigate("stock_counts", c.id)}>{t("stock_counts.show")}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {counts.data?.length === 0 && <p className="empty">{t("stock_counts.none")}</p>}
      </section>

      {title !== null && (
        <Modal
          title={t("stock_counts.start")}
          onClose={() => setTitle(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setTitle(null)}>{t("common.cancel")}</Button>
              <Button type="submit" form="start-count" disabled={!title.trim()} isLoading={start.isPending}>{t("stock_counts.begin")}</Button>
            </>
          }
        >
          <form id="start-count" className="stack" onSubmit={(e) => { e.preventDefault(); if (title.trim()) start.mutate(); }}>
            <Field label={t("stock_counts.name")} hint={t("stock_counts.nameHint")} required>
              <input maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            {start.error && <p className="notice notice-danger" role="alert">{start.error.message}</p>}
          </form>
        </Modal>
      )}
    </div>
  );
};
