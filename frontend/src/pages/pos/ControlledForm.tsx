import React from "react";
import { ShieldAlert } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Badge, BadgeVariant } from "../../components/ui/Badge";
import { Field } from "../../components/ui/Field";
import type { Customer } from "../../types";
import { Purchaser, Schedule, requiredFields } from "./controlled";

const COLOURS: Record<Schedule, BadgeVariant> = {
  schedule_1: "danger",
  schedule_2: "warning",
  schedule_3: "info",
  unscheduled_controlled: "info",
};

interface ControlledFormProps {
  schedules: Schedule[];
  customer: Customer | null;
  purchaser: Purchaser;
  onChange: (purchaser: Purchaser) => void;
}

/** Who takes the controlled medicines, and on which prescription. */
export const ControlledForm: React.FC<ControlledFormProps> = ({ schedules, customer, purchaser, onChange }) => {
  const { t } = useI18n();
  const required: Array<keyof Purchaser> = requiredFields(schedules);
  const field = (key: keyof Purchaser, label: string, placeholder: string) => (
    <Field label={label} required={required.includes(key)}>
      <input
        value={purchaser[key]}
        onChange={(e) => onChange({ ...purchaser, [key]: e.target.value })}
        placeholder={placeholder}
        autoComplete="off"
      />
    </Field>
  );
  return (
    <section className="pos-section">
      <div className="pos-controlled">
        <div className="pos-controlled-title">
          <ShieldAlert size={18} />
          {t("pos.controlledWarningTitle")}
        </div>
        <div className="row row-wrap pos-schedules">
          {schedules.map((s) => (
            <Badge key={s} variant={COLOURS[s]}>
              {t(`pos.scheduleName.${s}`)}
            </Badge>
          ))}
        </div>
        <p className="muted pos-tiny">{t("pos.controlledWarningDesc")}</p>
        <div className="pos-purchaser">
          {field("name", t("pos.purchaserName"), customer?.name ?? t("pos.fullName"))}
          {field("idNumber", t("pos.purchaserId"), t("pos.nationalId"))}
          {field("phone", t("pos.purchaserPhone"), customer?.phone ?? "01xxxxxxxxx")}
          {field("prescription", t("pos.prescriptionRef"), t("pos.prescriptionNumber"))}
          <div className="pos-span">{field("doctor", t("pos.doctorName"), t("pos.doctorNameLicense"))}</div>
        </div>
      </div>
    </section>
  );
};
