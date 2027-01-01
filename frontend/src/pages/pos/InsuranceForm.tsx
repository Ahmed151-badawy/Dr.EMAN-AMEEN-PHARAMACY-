import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { Field } from "../../components/ui/Field";
import { Skeleton } from "../../components/ui/Skeleton";
import { insuranceApi } from "../../services/api/insurance";
import { money } from "../../lib/format";
import { insuranceSplit } from "./cart";
import type { InsuranceDetails } from "./useSaleDetails";

interface InsuranceFormProps {
  total: number;
  value: InsuranceDetails;
  onChange: (value: InsuranceDetails) => void;
}

export const InsuranceForm: React.FC<InsuranceFormProps> = ({ total, value, onChange }) => {
  const { t } = useI18n();
  const { data: companies, error } = useQuery({
    queryKey: ["insurance", "companies", "active"],
    queryFn: () => insuranceApi.companies(true),
  });
  const split = insuranceSplit(total, value.covered);
  const input = (key: keyof InsuranceDetails) => ({
    value: value[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [key]: e.target.value }),
  });

  if (error) return <div className="notice notice-danger">{error.message}</div>;
  if (!companies) return <Skeleton height="80px" />;
  if (companies.length === 0) return <div className="notice notice-warning">{t("pos.noInsuranceCompanies")}</div>;
  return (
    <div className="pos-box">
      <Field label={t("pos.insuranceCompany")} required>
        <select {...input("companyId")}>
          <option value="">{t("pos.insuranceCompanyChoose")}</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="pos-purchaser">
        <Field label={t("pos.insuranceMember")} required>
          <input {...input("memberNumber")} maxLength={100} autoComplete="off" />
        </Field>
        <Field label={t("pos.insuranceApproval")}>
          <input {...input("approvalNumber")} maxLength={100} autoComplete="off" />
        </Field>
      </div>
      <Field
        label={t("pos.insuranceCovered")}
        required
        error={value.covered && !split.valid ? t("pos.insuranceAmountInvalid") : undefined}
      >
        <input {...input("covered")} type="number" min="0" max={total} step="0.01" inputMode="decimal" />
      </Field>
      <div className="row row-between strong" aria-live="polite">
        <span>{t("pos.customerPaysCash")}</span>
        <span className="num">
          {money(split.customerPays)} {t("common.egp")}
        </span>
      </div>
    </div>
  );
};
