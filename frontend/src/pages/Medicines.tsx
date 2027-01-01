import React, { useEffect, useState } from "react";
import { AlertTriangle, Calendar, History, Layers, Pill, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/i18nContext";
import { inventoryApi } from "../services/api/inventory";
import { Medicine } from "../types";
import { AddBatchDialog } from "./medicines/AddBatchDialog";
import { DeactivateDialog } from "./medicines/DeactivateDialog";
import { MedicineDetails } from "./medicines/MedicineDetails";
import { MedicineFilters } from "./medicines/MedicineFilters";
import { MedicineForm } from "./medicines/MedicineForm";
import { MedicineTable } from "./medicines/MedicineTable";
import { MovementsTab } from "./medicines/MovementsTab";
import { ExpiringTab, LowStockTab } from "./medicines/StockTabs";
import { WriteOffBatch, WriteOffDialog } from "./medicines/WriteOffDialog";
import { useMedicineList } from "./medicines/useMedicineList";
import "./medicines/medicines.css";

type TabKey = "all" | "lowStock" | "expiring" | "movements";

interface MedicinesProps {
  initialSearch?: string;
}

export const Medicines: React.FC<MedicinesProps> = ({ initialSearch }) => {
  const { t } = useI18n();
  const { user } = useAuth();
  const canManage = user?.role === "admin" || user?.role === "pharmacist" || user?.role === "inventory_manager";

  const [tab, setTab] = useState<TabKey>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ medicine: Medicine | null } | null>(null);
  const [batchFor, setBatchFor] = useState<string | null>(null);
  const [writingOff, setWritingOff] = useState<WriteOffBatch | null>(null);
  const [deactivating, setDeactivating] = useState<Medicine | null>(null);

  useEffect(() => {
    if (initialSearch) setTab("all");
  }, [initialSearch]);

  const list = useMedicineList(initialSearch, tab === "all");
  const lowStock = useQuery({
    queryKey: ["inventory", "lowStock"],
    queryFn: () => inventoryApi.getLowStock(),
    enabled: tab === "lowStock",
  });
  const expiring = useQuery({
    queryKey: ["inventory", "expiring"],
    queryFn: () => inventoryApi.getExpiring(60),
    enabled: tab === "expiring",
  });

  const tabs: Array<{ key: TabKey; icon: React.ReactNode; count?: number; danger?: boolean }> = [
    { key: "all", icon: <Layers size={16} /> },
    { key: "lowStock", icon: <AlertTriangle size={16} />, count: lowStock.data?.length },
    { key: "expiring", icon: <Calendar size={16} />, count: expiring.data?.length, danger: true },
    { key: "movements", icon: <History size={16} /> },
  ];

  return (
    <div className="page">
      <PageHeader icon={<Pill size={28} />} title={t("medicines.title")} subtitle={t("medicines.subtitle")}>
        {canManage && (
          <Button onClick={() => setEditing({ medicine: null })} leftIcon={<Plus size={18} />}>
            {t("medicines.addMedicine")}
          </Button>
        )}
      </PageHeader>

      <div className="tabs" role="tablist">
        {tabs.map(({ key, icon, count, danger }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className="tab med-tab"
            onClick={() => setTab(key)}
          >
            {icon}
            {t(`medicines.tabs.${key}`)}
            {!!count && <span className={`med-count${danger ? " med-count-danger" : ""}`}>{count}</span>}
          </button>
        ))}
      </div>

      <section className="card-flat stack">
        {tab === "all" && (
          <>
            <MedicineFilters list={list} />
            <MedicineTable list={list} canManage={canManage} onOpen={setOpenId} onAddBatch={setBatchFor} />
          </>
        )}
        {tab === "lowStock" && <LowStockTab query={lowStock} canManage={canManage} onAddBatch={setBatchFor} />}
        {tab === "expiring" && <ExpiringTab query={expiring} canManage={canManage} onWriteOff={setWritingOff} />}
        {tab === "movements" && <MovementsTab />}
      </section>

      {openId && (
        <MedicineDetails
          medicineId={openId}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onEdit={(medicine) => {
            setOpenId(null);
            setEditing({ medicine });
          }}
          onDeactivate={setDeactivating}
          onAddBatch={setBatchFor}
          onWriteOff={setWritingOff}
        />
      )}
      {editing && <MedicineForm medicine={editing.medicine} onClose={() => setEditing(null)} />}
      {batchFor && <AddBatchDialog medicineId={batchFor} onClose={() => setBatchFor(null)} />}
      {writingOff && <WriteOffDialog batch={writingOff} onClose={() => setWritingOff(null)} />}
      {deactivating && (
        <DeactivateDialog
          medicine={deactivating}
          onClose={() => setDeactivating(null)}
          onDone={() => {
            setDeactivating(null);
            setOpenId(null);
          }}
        />
      )}
    </div>
  );
};
