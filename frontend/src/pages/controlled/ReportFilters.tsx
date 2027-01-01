import React from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import { medicinesApi } from "../../services/api/medicines";
import type { ControlledReportFilters } from "../../types";

const SCHEDULES = ["schedule_1", "schedule_2", "schedule_3", "unscheduled_controlled"];

interface ReportFiltersProps {
  filters: ControlledReportFilters;
  onChange: (part: ControlledReportFilters) => void;
  onReset: () => void;
}

export const ReportFilters: React.FC<ReportFiltersProps> = ({ filters, onChange, onReset }) => {
  const { t } = useI18n();
  const { data: medicines = [] } = useQuery({
    queryKey: ["medicines", "controlledList"],
    queryFn: () => medicinesApi.list({ is_controlled: true, active_only: false, limit: 200 }),
  });

  return (
    <section className="card-flat grid controlled-filters">
      <Field label={t("controlled_reports.filters.startDate")}>
        <input type="date" value={filters.start_date} onChange={(e) => onChange({ start_date: e.target.value })} />
      </Field>
      <Field label={t("controlled_reports.filters.endDate")}>
        <input type="date" value={filters.end_date} onChange={(e) => onChange({ end_date: e.target.value })} />
      </Field>
      <Field label={t("controlled_reports.filters.schedule")}>
        <select value={filters.controlled_schedule} onChange={(e) => onChange({ controlled_schedule: e.target.value })}>
          <option value="">{t("controlled_reports.filters.allSchedules")}</option>
          {SCHEDULES.map((schedule) => (
            <option key={schedule} value={schedule}>
              {t(`medicines.${schedule}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("controlled_reports.filters.type")}>
        <select value={filters.transaction_type} onChange={(e) => onChange({ transaction_type: e.target.value })}>
          <option value="all">{t("controlled_reports.filters.allTypes")}</option>
          <option value="sale">{t("controlled_reports.filters.salesOnly")}</option>
          <option value="return">{t("controlled_reports.filters.returnsOnly")}</option>
          <option value="adjustment">{t("controlled_reports.filters.adjustmentsOnly")}</option>
        </select>
      </Field>
      <Field label={t("controlled_reports.filters.medicine")}>
        <select value={filters.medicine_id} onChange={(e) => onChange({ medicine_id: e.target.value })}>
          <option value="">{t("controlled_reports.filters.allMedicines")}</option>
          {medicines.map((medicine) => (
            <option key={medicine.id} value={medicine.id}>
              {medicine.name} {medicine.name_ar ? `(${medicine.name_ar})` : ""}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("controlled_reports.filters.searchRef")}>
        <input value={filters.invoice_ref} onChange={(e) => onChange({ invoice_ref: e.target.value })} />
      </Field>
      <Button fullWidth variant="outline" onClick={onReset} leftIcon={<RotateCcw size={16} />}>
        {t("controlled_reports.filters.reset")}
      </Button>
    </section>
  );
};
