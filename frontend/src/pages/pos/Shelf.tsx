import React from "react";
import { Plus, Zap } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Skeleton } from "../../components/ui/Skeleton";
import { money } from "../../lib/format";
import { formatPackagingBreakdown } from "../../utils/packaging";
import type { Medicine } from "../../types";

interface ShelfProps {
  products: Medicine[] | undefined;
  isLoading: boolean;
  onPick: (medicine: Medicine) => void;
}

/** Quick access while nothing is being searched. */
export const Shelf: React.FC<ShelfProps> = ({ products, isLoading, onPick }) => {
  const { t, language } = useI18n();
  const isArabic = language === "ar";
  return (
    <>
      <div className="pos-panel-title">
        <span className="row">
          <Zap size={16} />
          {t("pos.quickAccess")}
        </span>
        <span className="muted small">{t("pos.quickAccessCount", { count: products?.length ?? 0 })}</span>
      </div>
      {isLoading && (
        <div className="stack-sm">
          <Skeleton height="56px" />
          <Skeleton height="56px" />
          <Skeleton height="56px" />
        </div>
      )}
      <div className="pos-shelf">
        {products?.map((medicine) => (
          <button key={medicine.id} type="button" className="pos-shelf-item" onClick={() => onPick(medicine)}>
            <span className="grow">
              <span className="pos-shelf-name">{isArabic && medicine.name_ar ? medicine.name_ar : medicine.name}</span>
              <span className="muted pos-tiny">
                {formatPackagingBreakdown(medicine.sellable_stock ?? 0, medicine.package_units, isArabic, medicine.base_unit_name)}
              </span>
            </span>
            <span className="pos-shelf-side">
              <span className="strong num">{t("pos.unitPrice", { price: money(medicine.selling_price) })}</span>
              <span className="pos-shelf-add">
                <Plus size={12} />
                {t("common.add")}
              </span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
};
