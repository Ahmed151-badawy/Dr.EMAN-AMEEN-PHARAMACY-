import React from "react";
import {
  Bell,
  CornerDownLeft,
  Landmark,
  LayoutDashboard,
  Package,
  PackagePlus,
  Pill,
  ReceiptText,
  Settings,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users, Wallet, ClipboardCheck, HeartHandshake, ShieldAlert, UserCog, History } from "lucide-react";
import { useI18n } from "../../../i18n/i18nContext";
import { money } from "../../../lib/format";
import type { Medicine } from "../../../types";
import { Badge } from "../../ui/Badge";
import type { SearchPage } from "./pages";
import type { SearchResult } from "./useGlobalSearch";

const PAGE_ICONS: Record<SearchPage, React.ReactNode> = {
  pos: <ShoppingCart size={18} color="var(--color-primary)" />,
  medicines: <Pill size={18} color="#0d9488" />,
  dashboard: <LayoutDashboard size={18} color="#6366f1" />,
  customers: <Users size={18} color="#3b82f6" />,
  purchases: <PackagePlus size={18} color="#10b981" />,
  suppliers: <Truck size={18} color="#f59e0b" />,
  sales: <ReceiptText size={18} color="#8b5cf6" />,
  financial: <Landmark size={18} color="#14b8a6" />,
  alerts: <Bell size={18} color="#ef4444" />,
  forecasts: <TrendingUp size={18} color="#ec4899" />,
  settings: <Settings size={18} color="#64748b" />,
  shifts: <Wallet size={18} color="#64748b" />,
  stock_counts: <ClipboardCheck size={18} color="#64748b" />,
  insurance: <HeartHandshake size={18} color="#64748b" />,
  controlled_reports: <ShieldAlert size={18} color="#64748b" />,
  users: <UserCog size={18} color="#64748b" />,
  audit: <History size={18} color="#64748b" />,
};

interface SearchOptionProps {
  id: string;
  result: SearchResult;
  selected: boolean;
  onSelect: () => void;
}

export const SearchOption: React.FC<SearchOptionProps> = ({ id, result, selected, onSelect }) => (
  <div id={id} role="option" aria-selected={selected} className="search-option" onClick={onSelect}>
    {result.type === "medicine" ? <MedicineContent medicine={result.medicine} /> : <PlainContent result={result} />}
    {selected && result.type !== "medicine" && <CornerDownLeft size={16} />}
  </div>
);

const PlainContent: React.FC<{ result: Exclude<SearchResult, { type: "medicine" }> }> = ({ result }) => {
  const { t } = useI18n();
  const isPage = result.type === "page";
  return (
    <>
      <span className="search-icon">
        {isPage ? PAGE_ICONS[result.page] : <Users size={18} color="var(--color-primary)" />}
      </span>
      <div className="grow">
        <div className="search-name">{isPage ? t(`search.pages.${result.page}.title`) : result.customer.name}</div>
        <div className="search-detail">
          {isPage ? t(`search.pages.${result.page}.description`) : result.customer.phone || t("search.noPhone")}
        </div>
      </div>
    </>
  );
};

const MedicineContent: React.FC<{ medicine: Medicine }> = ({ medicine }) => {
  const { t, language } = useI18n();
  const arabic = language === "ar";
  const general = medicine.product_type === "general";
  const stock = medicine.sellable_stock ?? 0;
  const form = medicine.dosage_form;
  return (
    <>
      <span className={`search-icon ${general ? "search-icon-general" : "search-icon-medicine"}`}>
        {general ? <Package size={18} /> : <Pill size={18} />}
      </span>
      <div className="grow">
        <div className="search-names">
          <span className="search-name">{arabic && medicine.name_ar ? medicine.name_ar : medicine.name}</span>
          {medicine.name_ar && <span className="muted small">({arabic ? medicine.name : medicine.name_ar})</span>}
          {general ? (
            <Badge variant="warning">{t("search.general")}</Badge>
          ) : (
            form && <Badge>{arabic ? form.name_ar : form.name_en}</Badge>
          )}
        </div>
        <div className="search-detail search-codes">
          {medicine.barcode && <span>{medicine.barcode}</span>}
          {medicine.sku && <span>SKU: {medicine.sku}</span>}
          {medicine.strength && <span>{medicine.strength}</span>}
        </div>
      </div>
      <div className="search-price">
        <div className="search-name">
          {money(medicine.selling_price)} {t("common.egp")}
        </div>
        <div className={`search-stock ${stock > 0 ? "search-in-stock" : "search-out-of-stock"}`}>
          {stock > 0 ? t("search.stock", { count: stock }) : t("search.outOfStock")}
        </div>
      </div>
    </>
  );
};
