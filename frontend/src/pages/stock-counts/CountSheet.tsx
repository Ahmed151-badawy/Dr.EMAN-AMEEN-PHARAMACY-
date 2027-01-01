import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { PageHeader } from "../../components/ui/PageHeader";
import { MedicineSearchSelect } from "../../components/common/MedicineSearchSelect";
import { stockCountsApi } from "../../services/api/stockCounts";
import { money, num } from "../../lib/format";
import { navigate } from "../../lib/router";
import type { Medicine } from "../../types";
import { COUNT_BADGE } from "../StockCounts";
import { CountMedicine } from "./CountMedicine";

const PAGE = 50;

export const CountSheet: React.FC<{ countId: string }> = ({ countId }) => {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const queries = useQueryClient();
  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [confirm, setConfirm] = useState<"post" | "cancel" | null>(null);

  const count = useQuery({ queryKey: ["stock-counts", countId], queryFn: () => stockCountsApi.get(countId) });
  const lines = useQuery({
    queryKey: ["stock-counts", countId, "lines", onlyDifferent, limit],
    queryFn: () => stockCountsApi.lines(countId, { only_different: onlyDifferent, limit }),
    placeholderData: (previous) => previous,
  });
  const refresh = () => queries.invalidateQueries({ queryKey: ["stock-counts"] });
  const remove = useMutation({
    mutationFn: (lineId: string) => stockCountsApi.removeLine(countId, lineId),
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });
  const finish = useMutation({
    mutationFn: (how: "post" | "cancel") => stockCountsApi[how](countId),
    onSuccess: () => {
      setConfirm(null);
      queries.invalidateQueries();
    },
  });

  const c = count.data;
  if (!c) return count.error ? <p className="notice notice-danger">{count.error.message}</p> : null;
  const isOpen = c.status === "open";
  const mayPost = user?.role === "admin" || user?.role === "pharmacist";

  return (
    <div className="page">
      <PageHeader icon={<ClipboardCheck size={28} />} title={c.title} subtitle={c.created_by_name}>
        <span className={`badge ${COUNT_BADGE[c.status]}`}>{t(`stock_counts.status_${c.status}`)}</span>
        <Button variant="outline" onClick={() => navigate("stock_counts")}>{t("common.back")}</Button>
        {isOpen && mayPost && (
          <>
            <Button variant="outline" onClick={() => setConfirm("cancel")}>{t("stock_counts.cancelCount")}</Button>
            <Button disabled={c.lines === 0} onClick={() => setConfirm("post")}>{t("stock_counts.post")}</Button>
          </>
        )}
      </PageHeader>

      {isOpen && (
        <section className="card-flat stack">
          <MedicineSearchSelect
            value={medicine?.id ?? ""}
            onSelect={setMedicine}
            placeholder={t("stock_counts.find")}
          />
          {medicine && <CountMedicine key={medicine.id} countId={countId} medicine={medicine} onSaved={refresh} />}
        </section>
      )}

      <div className="grid">
        {[["lines", c.lines], ["different", c.lines_different], ["value", money(c.value_difference)]].map(([key, value]) => (
          <div key={key} className="card-flat">
            <div className="stat-label">{t(`stock_counts.${key}`)}</div>
            <div className={`stat-value ${key === "value" && num(c.value_difference) < 0 ? "text-danger" : ""}`}>{value}</div>
          </div>
        ))}
      </div>

      <section className="card-flat card-flush">
        <label className="check card-flat">
          <input type="checkbox" checked={onlyDifferent} onChange={(e) => setOnlyDifferent(e.target.checked)} />
          {t("stock_counts.onlyDifferent")}
        </label>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("stock_counts.product")}</th>
                <th>{t("stock_counts.batch")}</th>
                <th>{t("stock_counts.expiry")}</th>
                <th className="num">{t("stock_counts.inSystem")}</th>
                <th className="num">{t("stock_counts.found")}</th>
                <th className="num">{t("stock_counts.difference")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lines.data?.map((l) => (
                <tr key={l.id}>
                  <td className="strong">{(language === "ar" && l.medicine_name_ar) || l.medicine_name}</td>
                  <td>{l.batch_number ?? "-"}</td>
                  <td className="num">{l.expiry_date}</td>
                  <td className="num">{l.expected_quantity}</td>
                  <td className="num">{l.counted_quantity} <span className="muted small">{l.base_unit_name}</span></td>
                  <td className={`num strong ${l.difference < 0 ? "text-danger" : ""}`} dir="ltr">{l.difference > 0 ? `+${l.difference}` : l.difference}</td>
                  <td>
                    {isOpen && (
                      <button className="icon-button" aria-label={t("common.delete")} onClick={() => remove.mutate(l.id)}>
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lines.data?.length === 0 && <p className="empty">{t("stock_counts.nothingCounted")}</p>}
      </section>
      {(lines.data?.length ?? 0) >= limit && limit < 500 && (
        <Button variant="outline" onClick={() => setLimit(Math.min(500, limit + PAGE))}>{t("stock_counts.more")}</Button>
      )}

      {confirm && (
        <Modal
          title={t(confirm === "post" ? "stock_counts.post" : "stock_counts.cancelCount")}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setConfirm(null)}>{t("common.back")}</Button>
              <Button variant={confirm === "post" ? "primary" : "danger"} isLoading={finish.isPending} onClick={() => finish.mutate(confirm)}>
                {t("common.confirm")}
              </Button>
            </>
          }
        >
          <p>{t(confirm === "post" ? "stock_counts.postExplain" : "stock_counts.cancelExplain", { count: c.lines_different })}</p>
          {finish.error && <p className="notice notice-danger" role="alert">{finish.error.message}</p>}
        </Modal>
      )}
    </div>
  );
};
