import React from "react";
import { Banknote, CreditCard, FileText, LucideIcon, ShieldCheck, Wallet } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import type { PaymentMethod } from "../../types";

const METHODS: Array<[PaymentMethod, LucideIcon]> = [
  ["cash", Banknote],
  ["card", CreditCard],
  ["wallet", Wallet],
  ["insurance", ShieldCheck],
  ["credit", FileText],
];

interface PaymentSectionProps {
  payment: PaymentMethod;
  onChange: (payment: PaymentMethod) => void;
  /** What the chosen method still asks for */
  children?: React.ReactNode;
}

export const PaymentSection: React.FC<PaymentSectionProps> = ({ payment, onChange, children }) => {
  const { t } = useI18n();
  return (
    <section className="pos-section">
      <span className="pos-section-title">{t("pos.paymentMethod")}</span>
      <div className="pos-payments">
        {METHODS.map(([method, Icon]) => (
          <button key={method} type="button" className="pos-payment" aria-pressed={payment === method} onClick={() => onChange(method)}>
            <Icon size={16} />
            {t(`pos.${method}`)}
          </button>
        ))}
      </div>
      {children}
    </section>
  );
};
