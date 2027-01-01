import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartHandshake } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { ClaimStatus, InsuranceClaim, insuranceApi } from "../services/api/insurance";
import { dateTime, money, today } from "../lib/format";
import { href } from "../lib/router";

const PAGE = 50;
const STATUSES: ClaimStatus[] = ["pending", "submitted", "paid", "rejected"];
const BADGE: Record<ClaimStatus, string> = { pending: "badge-warning", submitted: "badge-info", paid: "badge-success", rejected: "badge-danger" };

export const Insurance: React.FC = () => {
  const { t, language } = useI18n();
  const [status, setStatus] = useState<ClaimStatus | "">("pending");
  const [company, setCompany] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<InsuranceClaim | null>(null);
  const [managing, setManaging] = useState(false);
  const companies = useQuery({ queryKey: ["insurance", "companies", "all"], queryFn: () => insuranceApi.companies(false) });
  const claims = useQuery({
    queryKey: ["insurance", "claims", status, company, page],
    queryFn: () => insuranceApi.claims({ status: status || undefined, company_id: company || undefined, limit: PAGE, offset: page * PAGE }),
  });

  return (
    <div className="page">
      <PageHeader icon={<HeartHandshake size={28} />} title={t("insurance.title")} subtitle={t("insurance.subtitle")}>
        <Button variant="outline" onClick={() => setManaging(true)}>{t("insurance.companies")}</Button>
      </PageHeader>

      <div className="card-flat grid">
        <Field label={t("common.status")}>
          <select value={status} onChange={(e) => { setStatus(e.target.value as ClaimStatus | ""); setPage(0); }}>
            <option value="">{t("common.all")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`insurance.${s}`)}</option>)}
          </select>
        </Field>
        <Field label={t("insurance.company")}>
          <select value={company} onChange={(e) => { setCompany(e.target.value); setPage(0); }}>
            <option value="">{t("common.all")}</option>
            {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>

      <section className="card-flat card-flush">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("common.date")}</th>
                <th>{t("insurance.company")}</th>
                <th>{t("insurance.member")}</th>
                <th>{t("insurance.approval")}</th>
                <th className="num">{t("insurance.claimed")}</th>
                <th className="num">{t("insurance.received")}</th>
                <th>{t("common.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {claims.data?.map((c) => (
                <tr key={c.id}>
                  <td><a href={href("sales", c.sale_id)}>{dateTime(c.sold_at, language)}</a></td>
                  <td>{c.company_name}</td>
                  <td>{c.member_number}</td>
                  <td>{c.approval_number ?? "-"}</td>
                  <td className="num">{money(c.amount_covered)}</td>
                  <td className="num">{money(c.amount_paid)}</td>
                  <td><span className={`badge ${BADGE[c.status]}`}>{t(`insurance.${c.status}`)}</span></td>
                  <td><Button size="sm" variant="ghost" onClick={() => setEditing(c)}>{t("insurance.update")}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {claims.data?.length === 0 && <p className="empty">{t("insurance.none")}</p>}
      </section>
      {(page > 0 || claims.data?.length === PAGE) && (
        <div className="row row-end">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("shifts.newer")}</Button>
          <Button size="sm" variant="outline" disabled={(claims.data?.length ?? 0) < PAGE} onClick={() => setPage(page + 1)}>{t("shifts.older")}</Button>
        </div>
      )}

      {editing && <ClaimModal claim={editing} onClose={() => setEditing(null)} />}
      {managing && <CompaniesModal onClose={() => setManaging(false)} />}
    </div>
  );
};

const ClaimModal: React.FC<{ claim: InsuranceClaim; onClose: () => void }> = ({ claim, onClose }) => {
  const { t } = useI18n();
  const queries = useQueryClient();
  const [status, setStatus] = useState<ClaimStatus>(claim.status === "pending" ? "submitted" : claim.status);
  const [amount, setAmount] = useState(claim.status === "paid" ? claim.amount_paid : claim.amount_covered);
  const [paidOn, setPaidOn] = useState(claim.paid_on ?? today());
  const [notes, setNotes] = useState(claim.notes ?? "");
  const save = useMutation({
    mutationFn: () =>
      insuranceApi.updateClaim(claim.id, { status, notes, ...(status === "paid" ? { amount_paid: amount, paid_on: paidOn } : {}) }),
    onSuccess: () => {
      queries.invalidateQueries({ queryKey: ["insurance"] });
      queries.invalidateQueries({ queryKey: ["financial"] });
      onClose();
    },
  });

  return (
    <Modal
      title={`${claim.company_name} · ${money(claim.amount_covered)} ${t("common.egp")}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" form="claim" isLoading={save.isPending}>{t("common.save")}</Button>
        </>
      }
    >
      <form id="claim" className="stack" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label={t("common.status")}>
          <select value={status} onChange={(e) => setStatus(e.target.value as ClaimStatus)}>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`insurance.${s}`)}</option>)}
          </select>
        </Field>
        {status === "paid" && (
          <div className="grid-2">
            <Field label={t("insurance.received")} required>
              <input type="number" min="0" max={claim.amount_covered} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label={t("common.date")} required>
              <input type="date" required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
            </Field>
          </div>
        )}
        <Field label={t("common.notes")}>
          <textarea rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {save.error && <p className="notice notice-danger" role="alert">{save.error.message}</p>}
      </form>
    </Modal>
  );
};

const CompaniesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useI18n();
  const toast = useToast();
  const queries = useQueryClient();
  const [name, setName] = useState("");
  const companies = useQuery({ queryKey: ["insurance", "companies", "all"], queryFn: () => insuranceApi.companies(false) });
  const options = {
    onSuccess: () => {
      setName("");
      queries.invalidateQueries({ queryKey: ["insurance"] });
    },
    onError: (e: Error) => toast.error(e.message),
  };
  const add = useMutation({ mutationFn: () => insuranceApi.addCompany(name.trim()), ...options });
  const edit = useMutation({ mutationFn: insuranceApi.editCompany, ...options });

  return (
    <Modal title={t("insurance.companies")} onClose={onClose}>
      <div className="stack">
        <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(); }}>
          <Field label={t("insurance.newCompany")}>
            <input maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Button type="submit" disabled={!name.trim()} isLoading={add.isPending}>{t("common.add")}</Button>
        </form>
        {companies.data?.map((c) => (
          <label key={c.id} className="check">
            <input type="checkbox" checked={c.is_active} onChange={() => edit.mutate({ ...c, is_active: !c.is_active })} />
            {c.name}
          </label>
        ))}
        {companies.data?.length === 0 && <p className="muted">{t("insurance.noCompanies")}</p>}
      </div>
    </Modal>
  );
};
