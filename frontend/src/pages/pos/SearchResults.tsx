import React from "react";
import { Pill, Plus } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Badge } from "../../components/ui/Badge";
import { Skeleton } from "../../components/ui/Skeleton";
import { money } from "../../lib/format";
import { formatPackagingBreakdown } from "../../utils/packaging";
import type { Medicine } from "../../types";
import { MedicineName } from "./MedicineName";

interface ResultProps {
  medicine: Medicine;
  isHighlighted: boolean;
  onHighlight: () => void;
  onPick: () => void;
}

const Result: React.FC<ResultProps> = ({ medicine, isHighlighted, onHighlight, onPick }) => {
  const { t, language } = useI18n();
  const stock = medicine.sellable_stock ?? 0;
  const expired = medicine.expired_stock ?? 0;
  const form = medicine.dosage_form;
  return (
    <button
      type="button"
      className={`pos-result${isHighlighted ? " is-highlighted" : ""}`}
      onClick={onPick}
      onMouseEnter={onHighlight}
    >
      <span className="pos-result-icon">
        <Pill size={20} />
      </span>
      <span className="grow">
        <span className="pos-result-name">
          <MedicineName medicine={medicine} />
          {isHighlighted && <kbd className="pos-enter">Enter ↵</kbd>}
        </span>
        <span className="pos-result-facts">
          {medicine.strength && <span className="pos-strength">{medicine.strength}</span>}
          {form && <span>{language === "ar" ? form.name_ar : form.name_en}</span>}
          {medicine.generic_name && <span>{t("pos.genericName", { name: medicine.generic_name })}</span>}
          {medicine.barcode && <span>{t("pos.barcodeLabel", { code: medicine.barcode })}</span>}
        </span>
      </span>
      <span className="pos-result-side">
        <span className="pos-price">{t("pos.unitPrice", { price: money(medicine.selling_price) })}</span>
        <Badge variant={stock <= 0 ? "danger" : stock <= medicine.minimum_stock ? "warning" : "success"}>
          {stock <= 0
            ? t("pos.outOfStock")
            : formatPackagingBreakdown(stock, medicine.package_units, language === "ar", medicine.base_unit_name)}
        </Badge>
        {expired > 0 && <Badge variant="danger">{t("medicines.expiredStock", { count: expired })}</Badge>}
      </span>
      <span className="pos-add">
        <Plus size={16} />
        {t("common.add")}
      </span>
    </button>
  );
};

interface SearchResultsProps {
  term: string;
  results: Medicine[] | undefined;
  isLoading: boolean;
  highlighted: number;
  onHighlight: (index: number) => void;
  onPick: (medicine: Medicine) => void;
}

export const SearchResults: React.FC<SearchResultsProps> = ({ term, results, isLoading, highlighted, onHighlight, onPick }) => {
  const { t } = useI18n();
  return (
    <>
      <div className="pos-panel-title">{t("pos.searchResults", { count: results?.length ?? 0 })}</div>
      {isLoading ? (
        <div className="stack-sm">
          <Skeleton height="60px" />
          <Skeleton height="60px" />
          <Skeleton height="60px" />
        </div>
      ) : results?.length ? (
        <div className="pos-results">
          {results.map((medicine, index) => (
            <Result
              key={medicine.id}
              medicine={medicine}
              isHighlighted={index === highlighted}
              onHighlight={() => onHighlight(index)}
              onPick={() => onPick(medicine)}
            />
          ))}
        </div>
      ) : (
        <div className="empty">{t("pos.noMedicineFound", { query: term })}</div>
      )}
    </>
  );
};
