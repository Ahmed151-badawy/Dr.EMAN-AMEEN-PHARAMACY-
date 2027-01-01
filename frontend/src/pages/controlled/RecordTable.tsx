import React from "react";
import { Clock } from "lucide-react";
import { Badge, BadgeVariant } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import type { ControlledTransactionItem } from "../../types";

const COLUMNS = [
  "dateTime",
  "type",
  "reference",
  "medicine",
  "schedule",
  "batch",
  "qtyUnit",
  "baseQty",
  "purchaser",
  "employee",
  "prescription",
];
const TYPE_BADGES: Record<string, BadgeVariant> = { sale: "success", return: "danger" };
const SCHEDULE_BADGES: Record<string, BadgeVariant> = { schedule_1: "danger", schedule_2: "warning", schedule_3: "info" };

export const RecordTable: React.FC<{ records: ControlledTransactionItem[] }> = ({ records }) => {
  const { t } = useI18n();
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column}>{t(`controlled_reports.table.${column}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            // A sale and its return share the item, so the transaction is part of the key
            <RecordRow key={`${record.transaction_id}-${record.item_id}`} record={record} />
          ))}
        </tbody>
      </table>
    </div>
  );
};

const RecordRow: React.FC<{ record: ControlledTransactionItem }> = ({ record }) => {
  const { t, language } = useI18n();
  const arabic = language === "ar";
  return (
    <tr>
      <td className="controlled-nowrap">
        <span className="controlled-time">
          <Clock size={14} />
          {dateTime(record.timestamp, language)}
        </span>
      </td>
      <td>
        <Badge className="controlled-nowrap" variant={TYPE_BADGES[record.type] ?? "neutral"}>
          {arabic ? record.type_display_ar : record.type_display_en}
        </Badge>
        {record.type === "void" && record.notes && (
          <div className="small muted controlled-reason">{t("controlled_reports.voidReason", { reason: record.notes })}</div>
        )}
      </td>
      <td className="controlled-reference">{record.transaction_id.slice(0, 8)}</td>
      <td>
        <div className="strong">{record.medicine_name}</div>
        {record.medicine_name_ar && <div className="small muted">{record.medicine_name_ar}</div>}
      </td>
      <td>
        <Badge className="controlled-nowrap" variant={SCHEDULE_BADGES[record.schedule ?? ""] ?? "neutral"}>
          {arabic ? record.schedule_display_ar : record.schedule_display_en}
        </Badge>
      </td>
      <td className="controlled-nowrap">{record.batch_number || "-"}</td>
      <td className="controlled-nowrap">
        <span className="strong">{record.quantity}</span> {record.package_unit}
      </td>
      <td className="controlled-nowrap">
        <BaseQuantity record={record} />
      </td>
      <td>
        <Purchaser record={record} />
      </td>
      <td className="controlled-nowrap">
        <div className="strong">{record.user_full_name || "-"}</div>
        {record.user_role && <div className="small muted">{t(`roles.${record.user_role}`)}</div>}
      </td>
      <td>
        {record.prescription_reference && (
          <div className="strong">
            {t("controlled_reports.prescriptionNumber")} <bdi>{record.prescription_reference}</bdi>
          </div>
        )}
        {record.doctor_name && (
          <div className="small muted">{t("controlled_reports.doctor", { name: record.doctor_name })}</div>
        )}
        {!record.prescription_reference && !record.doctor_name && <span className="muted">-</span>}
      </td>
    </tr>
  );
};

const BaseQuantity: React.FC<{ record: ControlledTransactionItem }> = ({ record }) => {
  const { t } = useI18n();
  if (record.type === "void") {
    return (
      <span className="muted">
        {record.base_quantity} <span className="small">({t("controlled_reports.voidNotCounted")})</span>
      </span>
    );
  }
  if (record.type === "adjustment") {
    return <bdi dir="ltr" className="strong">{record.base_quantity > 0 ? `+${record.base_quantity}` : record.base_quantity}</bdi>;
  }
  const returned = record.type === "return";
  return (
    <bdi dir="ltr" className={`strong ${returned ? "text-danger" : "text-success"}`}>
      {returned ? "-" : "+"}
      {record.base_quantity}
    </bdi>
  );
};

const Purchaser: React.FC<{ record: ControlledTransactionItem }> = ({ record }) => {
  const { t } = useI18n();
  if (record.type === "adjustment") return <>-</>;
  if (record.purchaser_name) {
    return (
      <>
        <div className="strong">{record.purchaser_name}</div>
        {record.purchaser_id_number && (
          <div className="small muted">
            {t("controlled_reports.purchaserId")} <bdi>{record.purchaser_id_number}</bdi>
          </div>
        )}
        {record.purchaser_phone && (
          <div className="small muted">
            📞 <bdi dir="ltr">{record.purchaser_phone}</bdi>
          </div>
        )}
      </>
    );
  }
  if (record.customer_name) {
    return (
      <>
        <div className="strong">{record.customer_name}</div>
        <div className="small muted">{t("controlled_reports.customerAccount")}</div>
      </>
    );
  }
  return <span className="muted">{t("controlled_reports.noPurchaser")}</span>;
};
