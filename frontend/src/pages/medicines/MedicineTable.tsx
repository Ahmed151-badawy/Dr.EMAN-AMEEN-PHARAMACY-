import React from "react";
import { FileText, Package, Plus, ShieldAlert } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { Medicine } from "../../types";
import { formatPackagingBreakdown } from "../../utils/packaging";
import { ListState } from "./ListState";
import { Pager } from "./Pager";
import { PriceTag } from "./PriceTag";
import { localName, textOr, tradeNames } from "./names";
import { MedicineList } from "./useMedicineList";

interface MedicineTableProps {
  list: MedicineList;
  canManage: boolean;
  onOpen: (id: string) => void;
  onAddBatch: (id: string) => void;
}

const NameCell: React.FC<{ med: Medicine; onOpen: () => void }> = ({ med, onOpen }) => {
  const { t, direction } = useI18n();
  const isArabic = direction === "rtl";
  const names = tradeNames(med, isArabic);
  return (
    <>
      <div className="row row-wrap med-name-row">
        <button type="button" className="med-name" onClick={onOpen}>
          {names.main}
          {names.other && <span className="muted small"> ({names.other})</span>}
        </button>
        {med.is_controlled && (
          <span className="med-mark med-mark-danger">
            <ShieldAlert size={11} aria-hidden />
            {t("medicines.controlledBadge")}
          </span>
        )}
        {med.product_type === "general" && (
          <span className="med-mark">
            {med.category_rel ? localName(med.category_rel, isArabic) : t("medicines.list.generalProduct")}
          </span>
        )}
      </div>
      <div className="row row-wrap small muted med-name-row">
        {med.sku && <span className="strong">{t("medicines.list.code")}: {med.sku}</span>}
        {med.strength && <span className="strong med-strength">{med.strength}</span>}
        {med.dosage_form && (
          <span>
            {localName(med.dosage_form, isArabic)}
            {med.dosage_form.subtype ? ` (${med.dosage_form.subtype})` : ""}
          </span>
        )}
        {med.generic_name && <span>• {med.generic_name}</span>}
      </div>
    </>
  );
};

const StockCell: React.FC<{ med: Medicine }> = ({ med }) => {
  const { t, direction } = useI18n();
  const stock = med.sellable_stock ?? 0;
  const expired = med.expired_stock ?? 0;
  return (
    <div className="stack-sm med-badges">
      {stock <= 0 ? (
        <Badge variant="danger">{t("pos.outOfStock")}</Badge>
      ) : (
        <Badge variant={stock <= med.minimum_stock ? "warning" : "success"}>
          {formatPackagingBreakdown(stock, med.package_units, direction === "rtl", med.base_unit_name)}
        </Badge>
      )}
      {expired > 0 && <Badge variant="danger">{t("medicines.expiredStock", { count: expired })}</Badge>}
    </div>
  );
};

const PrescriptionCell: React.FC<{ med: Medicine }> = ({ med }) => {
  const { t } = useI18n();
  if (med.is_controlled) {
    return (
      <Badge variant="danger" icon={<ShieldAlert size={12} aria-hidden />}>
        {textOr(t, `medicines.list.scheduleShort.${med.controlled_schedule}`, t("medicines.controlledBadge"))}
      </Badge>
    );
  }
  if (med.product_type === "general") return <span className="muted small">{t("medicines.list.general")}</span>;
  if (med.requires_prescription) return <Badge variant="warning">{t("medicines.rxRequired")}</Badge>;
  return <span className="muted small">{t("medicines.otc")}</span>;
};

export const MedicineTable: React.FC<MedicineTableProps> = ({ list, canManage, onOpen, onAddBatch }) => {
  const { t } = useI18n();
  const rows = list.rows ?? [];
  return (
    <ListState query={list.query} isEmpty={rows.length === 0} emptyIcon={<Package size={40} />} emptyText={t("medicines.emptyAll")}>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("medicines.movementMedicine")}</th>
              <th>{t("medicines.barcode")}</th>
              <th>{t("medicines.sellingPrice")}</th>
              <th>{t("medicines.currentStock")}</th>
              <th>{t("medicines.prescription")}</th>
              <th className="med-actions">{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((med) => (
              <tr key={med.id}>
                <td className="med-name-cell"><NameCell med={med} onOpen={() => onOpen(med.id)} /></td>
                <td className="muted">{med.barcode || "—"}</td>
                <td><PriceTag value={med.selling_price} /></td>
                <td><StockCell med={med} /></td>
                <td><PrescriptionCell med={med} /></td>
                <td className="med-actions">
                  <Button size="sm" variant="outline" onClick={() => onOpen(med.id)} leftIcon={<FileText size={14} />}>
                    {t("common.viewDetails")}
                  </Button>
                  {canManage && (
                    <Button size="sm" variant="secondary" onClick={() => onAddBatch(med.id)} leftIcon={<Plus size={14} />}>
                      {t("medicines.addBatch")}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager
        text={t("medicines.pagination", { from: list.offset + 1, to: list.offset + rows.length })}
        hasPrevious={list.offset > 0}
        hasNext={list.hasNext}
        onPrevious={list.previous}
        onNext={list.next}
      />
    </ListState>
  );
};
