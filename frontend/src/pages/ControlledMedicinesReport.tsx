import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n/i18nContext";
import { reportsApi } from "../services/api/reports";
import type { ControlledReportFilters } from "../types";
import { RecordTable } from "./controlled/RecordTable";
import { ReportFilters } from "./controlled/ReportFilters";
import { ReportPager } from "./controlled/ReportPager";
import { SummaryCards } from "./controlled/SummaryCards";
import { ListState } from "./sales/ListState";
import "./controlled/controlled.css";

const PAGE_SIZE = 20;
const NO_FILTERS: ControlledReportFilters = {
  start_date: "",
  end_date: "",
  medicine_id: "",
  controlled_schedule: "",
  transaction_type: "all",
  invoice_ref: "",
};

export const ControlledMedicinesReport: React.FC = () => {
  const { t } = useI18n();
  const { success, error } = useToast();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["controlledReport", filters, page],
    queryFn: () => reportsApi.getControlledMedicinesReport({ ...filters, page, limit: PAGE_SIZE }),
  });
  const records = query.data?.records ?? [];
  const count = query.data?.total_count ?? 0;

  const changeFilters = (next: ControlledReportFilters) => {
    setFilters(next);
    setPage(1);
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      await reportsApi.downloadControlledMedicinesExcel(filters);
      success(t("controlled_reports.exportSuccess"));
    } catch (e) {
      error((e instanceof Error && e.message) || t("controlled_reports.exportError"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page controlled-page">
      <PageHeader
        icon={<ShieldAlert size={28} />}
        title={t("controlled_reports.title")}
        subtitle={t("controlled_reports.subtitle")}
      >
        <Button variant="success" onClick={exportExcel} isLoading={exporting} leftIcon={<FileSpreadsheet size={18} />}>
          {exporting ? t("controlled_reports.exporting") : t("controlled_reports.exportExcel")}
        </Button>
      </PageHeader>

      <SummaryCards summary={query.data?.summary} isLoading={query.isLoading} />
      <ReportFilters
        filters={filters}
        onChange={(part) => changeFilters({ ...filters, ...part })}
        onReset={() => changeFilters(NO_FILTERS)}
      />

      <section className="card-flat stack">
        <ListState
          query={query}
          isEmpty={records.length === 0}
          emptyText={`${t("controlled_reports.table.empty")} ${t("controlled_reports.table.emptyDesc")}`}
          emptyIcon={<AlertTriangle size={36} />}
        >
          <RecordTable records={records} />
        </ListState>
        <ReportPager page={page} pages={Math.ceil(count / PAGE_SIZE)} count={count} onChange={setPage} />
      </section>
    </div>
  );
};
