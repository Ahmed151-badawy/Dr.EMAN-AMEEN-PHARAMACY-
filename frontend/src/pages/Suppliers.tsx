import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Truck } from "lucide-react";
import { useI18n } from "../i18n/i18nContext";
import { suppliersApi } from "../services/api/suppliers";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { PageHeader } from "../components/ui/PageHeader";
import { Supplier } from "../types";
import { Amount } from "./financial/shared/Amount";
import { LoadError } from "./financial/shared/LoadError";
import { PagedList } from "./financial/shared/PagedList";
import { useDebounced } from "./financial/shared/useDebounced";
import { usePagedQuery } from "./financial/shared/usePagedQuery";
import { ActivationDialog } from "./suppliers/ActivationDialog";
import { StatementDialog } from "./suppliers/StatementDialog";
import { SupplierFormDialog } from "./suppliers/SupplierFormDialog";
import { SupplierAction, SupplierTable } from "./suppliers/SupplierTable";
import { totals } from "./suppliers/balances";
import "./suppliers/suppliers.css";

const BalanceTotals: React.FC = () => {
  const { t } = useI18n();
  const { data, isError, refetch } = useQuery({ queryKey: ["suppliers", "balances"], queryFn: suppliersApi.balances });
  if (isError) return <LoadError onRetry={() => refetch()} />;
  if (!data) return null;
  const { owed, credit } = totals(data);
  return (
    <div className="stack-sm">
      <div className="grid">
        <Card>
          <div className="stat-label">{t("suppliers.totalOwed")}</div>
          <div className="stat-value"><Amount value={owed} /></div>
        </Card>
        {credit > 0 && (
          <Card>
            <div className="stat-label">{t("suppliers.totalCredit")}</div>
            <div className="stat-value"><Amount value={credit} /></div>
          </Card>
        )}
      </div>
      <p className="small muted">{t("suppliers.importedNote")}</p>
    </div>
  );
};

export const Suppliers: React.FC = () => {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [open, setOpen] = useState<{ action: SupplierAction | "add"; supplier?: Supplier } | null>(null);
  const search = useDebounced(text);
  const { data: balances = [] } = useQuery({ queryKey: ["suppliers", "balances"], queryFn: suppliersApi.balances });
  const list = usePagedQuery(["suppliers", "list", search, activeOnly], (page) =>
    // The server hides stopped suppliers unless told not to
    suppliersApi.list({ q: search, active_only: activeOnly, ...page })
  );
  const close = () => setOpen(null);
  const supplier = open?.supplier;

  return (
    <div className="page">
      <PageHeader icon={<Truck size={28} />} title={t("suppliers.title")} subtitle={t("suppliers.subtitle")}>
        <Button onClick={() => setOpen({ action: "add" })} leftIcon={<Plus size={18} />}>
          {t("suppliers.addSupplier")}
        </Button>
      </PageHeader>

      <BalanceTotals />

      <Card className="stack">
        <div className="row row-wrap">
          <div className="grow sup-search">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("suppliers.searchPlaceholder")}
              aria-label={t("suppliers.searchPlaceholder")}
              leftIcon={<Search size={18} />}
            />
          </div>
          <label className="check">
            <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} />
            {t("suppliers.activeFilter")}
          </label>
        </div>
        <PagedList list={list} empty={t("suppliers.emptySuppliers")} rangeKey="suppliers.pagination">
          {(rows) => (
            <SupplierTable rows={rows} balances={balances} onAction={(action, s) => setOpen({ action, supplier: s })} />
          )}
        </PagedList>
      </Card>

      {open?.action === "add" && <SupplierFormDialog onClose={close} />}
      {supplier && open.action === "edit" && <SupplierFormDialog supplier={supplier} onClose={close} />}
      {supplier && open.action === "activation" && <ActivationDialog supplier={supplier} onClose={close} />}
      {supplier && open.action === "statement" && (
        <StatementDialog supplier={supplier} onEdit={() => setOpen({ action: "edit", supplier })} onClose={close} />
      )}
    </div>
  );
};
