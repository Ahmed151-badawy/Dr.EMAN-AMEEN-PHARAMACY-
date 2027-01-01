import React from "react";
import { PackagePlus, Pill, ShoppingCart, UserPlus } from "lucide-react";
import type { NavItemKey } from "../../components/layout/navigation";
import { useI18n } from "../../i18n/i18nContext";

const ACTIONS = [
  { tab: "pos", name: "newSale", Icon: ShoppingCart },
  { tab: "medicines", name: "addMedicine", Icon: Pill },
  { tab: "purchases", name: "receivePurchase", Icon: PackagePlus },
  { tab: "customers", name: "addCustomer", Icon: UserPlus },
] as const;

export const QuickActions: React.FC<{ onNavigate: (tab: NavItemKey) => void }> = ({ onNavigate }) => {
  const { t } = useI18n();
  return (
    <section>
      <h2 className="actions-title">{t("dashboard.actions.title")}</h2>
      <div className="grid">
        {ACTIONS.map(({ tab, name, Icon }) => (
          <button key={tab} type="button" className={`card action action-${tab}`} onClick={() => onNavigate(tab)}>
            <span className="action-icon">
              <Icon size={22} />
            </span>
            <span>
              <span className="action-name">{t(`dashboard.actions.${name}`)}</span>
              <span className="action-note">{t(`dashboard.actions.${name}Desc`)}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};
