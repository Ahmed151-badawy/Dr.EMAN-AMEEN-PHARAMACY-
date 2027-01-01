import React, { ReactNode } from "react";
import { Boxes, Edit2, Pill, ShieldAlert, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { useI18n } from "../../i18n/i18nContext";
import { medicinesApi } from "../../services/api/medicines";
import { Medicine } from "../../types";
import { formatPackagingBreakdown } from "../../utils/packaging";
import { BatchList } from "./BatchList";
import { PriceTag } from "./PriceTag";
import { ingredientName, localName, textOr, tradeNames } from "./names";
import { WriteOffBatch } from "./WriteOffDialog";

interface MedicineDetailsProps {
  medicineId: string;
  canManage: boolean;
  onClose: () => void;
  onEdit: (medicine: Medicine) => void;
  onDeactivate: (medicine: Medicine) => void;
  onAddBatch: (medicineId: string) => void;
  onWriteOff: (batch: WriteOffBatch) => void;
}

const Badges: React.FC<{ med: Medicine }> = ({ med }) => {
  const { t, direction } = useI18n();
  const isArabic = direction === "rtl";
  const isGeneral = med.product_type === "general";
  return (
    <div className="row row-wrap med-badge-row">
      {isGeneral ? (
        <Badge variant="success" icon={<ShoppingBag size={12} aria-hidden />}>
          {med.category_rel ? localName(med.category_rel, isArabic) : t("medicines.list.generalProduct")}
        </Badge>
      ) : (
        <Badge variant="info" icon={<Pill size={12} aria-hidden />}>{t("medicines.list.humanMedicine")}</Badge>
      )}
      {med.sku && <Badge>{t("medicines.list.code")}: {med.sku}</Badge>}
      {med.drug_family && <Badge variant="info">{localName(med.drug_family, isArabic)}</Badge>}
      {med.dosage_form && (
        <Badge>
          {localName(med.dosage_form, isArabic)}
          {med.dosage_form.subtype ? ` (${med.dosage_form.subtype})` : ""}
        </Badge>
      )}
      {med.strength && <Badge variant="info">{med.strength}</Badge>}
      {!isGeneral && (med.is_controlled ? (
        <Badge variant="danger" icon={<ShieldAlert size={12} aria-hidden />}>
          {textOr(t, `medicines.schedules.${med.controlled_schedule}`, t("medicines.controlledBadge"))}
        </Badge>
      ) : med.requires_prescription ? (
        <Badge variant="warning">{t("medicines.rxRequired")}</Badge>
      ) : (
        <Badge variant="success">{t("medicines.otc")}</Badge>
      ))}
    </div>
  );
};

const Specs: React.FC<{ med: Medicine }> = ({ med }) => {
  const { t, direction } = useI18n();
  const expired = med.expired_stock ?? 0;
  const spec = (label: string, value: ReactNode) => (
    <div>
      <div className="muted">{t(label)}</div>
      <div className="strong">{value}</div>
    </div>
  );
  return (
    <div className="med-specs">
      {spec("medicines.sellingPrice", <PriceTag value={med.selling_price} />)}
      {spec("medicines.currentStock", <>
        {formatPackagingBreakdown(med.sellable_stock ?? 0, med.package_units, direction === "rtl", med.base_unit_name)}
        {expired > 0 && <div><Badge variant="danger">{t("medicines.expiredStock", { count: expired })}</Badge></div>}
      </>)}
      {spec("medicines.minimumStock", `${med.minimum_stock} ${med.base_unit_name || t("common.units")}`)}
      {spec("medicines.barcode", med.barcode || "—")}
      {spec("medicines.baseUnitName", med.base_unit_name || "Unit")}
      {spec("medicines.prescription", t(med.requires_prescription ? "medicines.rxRequired" : "medicines.otc"))}
    </div>
  );
};

const Ingredients: React.FC<{ med: Medicine }> = ({ med }) => {
  const { t } = useI18n();
  if (!med.active_ingredients?.length) return null;
  return (
    <section className="stack-sm">
      <h3 className="med-section-title"><Tag size={16} />{t("medicines.activeIngredients")}</h3>
      <div className="row row-wrap">
        {med.active_ingredients.map((item) => (
          <div key={item.id ?? item.active_ingredient_id} className="row med-ingredient">
            <span className="strong">
              {item.active_ingredient ? ingredientName(item.active_ingredient) : t("medicines.activeIngredients")}
            </span>
            {(item.display_strength || item.strength_value) && (
              <Badge variant="info">
                {item.display_strength || `${item.strength_value} ${item.strength_unit || "mg"}`}
              </Badge>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

const Units: React.FC<{ med: Medicine }> = ({ med }) => {
  const { t } = useI18n();
  if (!med.package_units?.length) return null;
  return (
    <section className="stack-sm">
      <h3 className="med-section-title"><Boxes size={16} />{t("medicines.packageUnits")}</h3>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("medicines.unitNameAr")}</th>
              <th>{t("medicines.unitNameEn")}</th>
              <th>{t("medicines.conversionFactor")}</th>
              <th>{t("medicines.unitSellingPrice")}</th>
              <th>{t("medicines.unitBarcode")}</th>
              <th>{t("medicines.isBaseUnit")}</th>
            </tr>
          </thead>
          <tbody>
            {med.package_units.map((u, i) => (
              <tr key={u.id ?? i}>
                <td className="strong">{u.unit_name_ar}</td>
                <td>{u.unit_name_en}</td>
                <td>x{Number(u.conversion_factor)}</td>
                <td><PriceTag value={u.selling_price} /></td>
                <td className="muted">{u.barcode || "—"}</td>
                <td>
                  {u.is_base_unit && <Badge variant="success">{t("medicines.isBaseUnit")}</Badge>}
                  {u.is_default_dispense && !u.is_base_unit && <Badge variant="info">{t("medicines.isDefaultDispense")}</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const MedicineDetails: React.FC<MedicineDetailsProps> = (props) => {
  const { medicineId, canManage, onClose, onEdit, onDeactivate, onAddBatch, onWriteOff } = props;
  const { t, direction } = useI18n();
  const { data: med, error } = useQuery({
    queryKey: ["medicines", "detail", medicineId],
    queryFn: () => medicinesApi.get(medicineId),
  });

  if (!med) {
    return (
      <Modal wide title={t("medicines.medicineDetails")} onClose={onClose}>
        {error ? <div className="notice notice-danger" role="alert">{error.message}</div> : <Skeleton height="240px" />}
      </Modal>
    );
  }

  const names = tradeNames(med, direction === "rtl");
  return (
    <Modal
      wide
      title={<>{names.main}{names.other && <span className="muted small"> ({names.other})</span>}</>}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <>
              <div className="med-foot-start">
                <Button variant="danger" onClick={() => onDeactivate(med)} leftIcon={<Trash2 size={16} />}>
                  {t("medicines.deleteMedicine")}
                </Button>
              </div>
              <Button variant="outline" onClick={() => onEdit(med)} leftIcon={<Edit2 size={16} />}>
                {t("medicines.editMedicine")}
              </Button>
            </>
          )}
          <Button onClick={onClose}>{t("common.close")}</Button>
        </>
      }
    >
      <div className="stack">
        {(med.generic_name || med.manufacturer) && (
          <div className="muted">{[med.generic_name, med.manufacturer].filter(Boolean).join(" • ")}</div>
        )}
        <Badges med={med} />
        <Specs med={med} />
        <Ingredients med={med} />
        <Units med={med} />
        <BatchList
          medicineId={med.id}
          canManage={canManage}
          onAddBatch={() => onAddBatch(med.id)}
          onWriteOff={onWriteOff}
        />
      </div>
    </Modal>
  );
};
