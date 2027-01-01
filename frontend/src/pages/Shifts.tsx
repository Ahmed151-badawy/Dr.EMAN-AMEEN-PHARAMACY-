import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Shift, shiftsApi } from "../services/api/shifts";
import { dateTime, money, num } from "../lib/format";
import { ShiftDetails } from "./shifts/ShiftDetails";
import { CloseShiftModal, MoveCashModal } from "./shifts/ShiftModals";

const PAGE = 20;

export const Shifts: React.FC = () => {
  const { t, language } = useI18n();
  const toast = useToast();
  const queries = useQueryClient();
  const [openingCash, setOpeningCash] = useState("");
  const [dialog, setDialog] = useState<"cash" | "close" | null>(null);
  const [details, setDetails] = useState<Shift | null>(null);
  const [page, setPage] = useState(0);

  const current = useQuery({ queryKey: ["shifts", "current"], queryFn: shiftsApi.current });
  const history = useQuery({
    queryKey: ["shifts", "list", page],
    queryFn: () => shiftsApi.list({ limit: PAGE, offset: page * PAGE }),
  });

  const done = (shift: Shift) => {
    setDialog(null);
    queries.invalidateQueries({ queryKey: ["shifts"] });
    if (shift.closed_at) setDetails(shift);
  };
  const open = useMutation({
    mutationFn: () => shiftsApi.open(openingCash || "0"),
    onSuccess: (shift) => {
      setOpeningCash("");
      done(shift);
    },
    onError: (e) => toast.error(e.message),
  });

  const shift = current.data;

  return (
    <div className="page">
      <PageHeader icon={<Wallet size={28} />} title={t("shifts.title")} subtitle={t("shifts.subtitle")} />

      {current.isSuccess && !shift && (
        <form
          className="card-flat stack"
          onSubmit={(e) => {
            e.preventDefault();
            open.mutate();
          }}
        >
          <h2>{t("shifts.openTitle")}</h2>
          <div className="row row-wrap">
            <Field label={t("shifts.openingCash")} hint={t("shifts.openingHint")}>
              <input type="number" min="0" step="0.01" inputMode="decimal" value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} />
            </Field>
            <Button type="submit" isLoading={open.isPending}>{t("shifts.open")}</Button>
          </div>
        </form>
      )}

      {shift && (
        <section className="card-flat stack">
          <div className="row row-between row-wrap">
            <div>
              <h2>{t("shifts.current")}</h2>
              <span className="muted small">{t("shifts.since", { time: dateTime(shift.opened_at, language) })}</span>
            </div>
            <div className="row row-wrap">
              <Button variant="outline" onClick={() => setDialog("cash")}>{t("shifts.moveCash")}</Button>
              <Button onClick={() => setDialog("close")}>{t("shifts.close")}</Button>
            </div>
          </div>
          <ShiftDetails shift={shift} />
        </section>
      )}

      <section className="card-flat card-flush">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("shifts.employee")}</th>
                <th>{t("shifts.openedAt")}</th>
                <th>{t("shifts.closedAt")}</th>
                <th className="num">{t("shifts.expected")}</th>
                <th className="num">{t("shifts.counted")}</th>
                <th className="num">{t("shifts.difference")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {history.data?.map((s) => (
                <tr key={s.id}>
                  <td>{s.user_name ?? "-"}</td>
                  <td>{dateTime(s.opened_at, language)}</td>
                  <td>{s.closed_at ? dateTime(s.closed_at, language) : <span className="badge badge-success">{t("shifts.isOpen")}</span>}</td>
                  <td className="num">{s.expected_cash === null ? "-" : money(s.expected_cash)}</td>
                  <td className="num">{s.counted_cash === null ? "-" : money(s.counted_cash)}</td>
                  <td className="num"><Difference value={s.difference} /></td>
                  <td><Button size="sm" variant="ghost" onClick={() => setDetails(s)}>{t("common.viewDetails")}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {history.data?.length === 0 && <p className="empty">{t("shifts.none")}</p>}
      </section>
      {(page > 0 || history.data?.length === PAGE) && (
        <div className="row row-end">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("shifts.newer")}</Button>
          <Button size="sm" variant="outline" disabled={(history.data?.length ?? 0) < PAGE} onClick={() => setPage(page + 1)}>{t("shifts.older")}</Button>
        </div>
      )}

      {dialog === "cash" && shift && <MoveCashModal shift={shift} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "close" && shift && <CloseShiftModal shift={shift} onClose={() => setDialog(null)} onDone={done} />}
      {details && (
        <Modal wide title={`${details.user_name ?? ""} · ${dateTime(details.opened_at, language)}`} onClose={() => setDetails(null)}>
          <ShiftDetails shift={details} />
        </Modal>
      )}
    </div>
  );
};

const Difference: React.FC<{ value: string | null }> = ({ value }) => {
  if (value === null) return <>-</>;
  const n = num(value);
  return <span className={n < 0 ? "text-danger strong" : n > 0 ? "strong" : "text-success"}>{money(n)}</span>;
};
