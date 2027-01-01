import React from "react";
import { Receipt } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { useI18n } from "../i18n/i18nContext";
import { SaleDialog } from "./sales/SaleDialog";
import { SalesList } from "./sales/SalesList";
import "./sales/sales.css";

interface SalesProps {
  /** The sale named in the address; opening and closing a sale changes the address */
  initialSaleId?: string | null;
  onClearInitialSaleId?: () => void;
}

export const Sales: React.FC<SalesProps> = ({ initialSaleId, onClearInitialSaleId }) => {
  const { t } = useI18n();
  return (
    <div className="page">
      <PageHeader icon={<Receipt size={28} />} title={t("sales.title")} subtitle={t("sales.subtitle")} />
      <SalesList />
      {initialSaleId && (
        <SaleDialog key={initialSaleId} saleId={initialSaleId} onClose={() => onClearInitialSaleId?.()} />
      )}
    </div>
  );
};
