import React, { useState } from "react";
import { DollarSign, Plus, Users } from "lucide-react";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/i18nContext";
import type { Customer, CustomerCreditAccount } from "../types";
import { CreditTermsDialog } from "./customers/CreditTermsDialog";
import { CustomerDialog, DetailTab } from "./customers/CustomerDialog";
import { CustomerForm } from "./customers/CustomerForm";
import { CustomerList } from "./customers/CustomerList";
import { PaymentDialog } from "./customers/PaymentDialog";
import { ReceivablesList } from "./customers/ReceivablesList";
import { Tabs } from "./customers/Tabs";
import "./customers/customers.css";

interface CustomersProps {
  onViewSale?: (saleId: string) => void;
}

type MainTab = "all" | "receivables";

export const Customers: React.FC<CustomersProps> = ({ onViewSale }) => {
  const { t } = useI18n();
  const { user } = useAuth();
  // The same roles may change customers and take their payments
  const canManage = user?.role === "admin" || user?.role === "pharmacist" || user?.role === "cashier";

  const [tab, setTab] = useState<MainTab>("all");
  const [details, setDetails] = useState<{ id: string; tab: DetailTab } | null>(null);
  const [form, setForm] = useState<{ customer: Customer | null } | null>(null);
  const [payment, setPayment] = useState<{ id: string; owed: number } | null>(null);
  const [terms, setTerms] = useState<{ id: string; credit: CustomerCreditAccount } | null>(null);

  const edit = (customer: Customer) => {
    setDetails(null);
    setForm({ customer });
  };
  const pay = (id: string, owed: number) => setPayment({ id, owed });

  return (
    <div className="page">
      <PageHeader icon={<Users size={28} />} title={t("customers.title")} subtitle={t("customers.subtitle")}>
        {canManage && (
          <Button onClick={() => setForm({ customer: null })} leftIcon={<Plus size={18} />}>
            {t("customers.addCustomer")}
          </Button>
        )}
      </PageHeader>

      <Tabs<MainTab>
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "all", label: t("customers.allCustomersTab"), icon: <Users size={16} /> },
          { key: "receivables", label: t("customers.receivablesTab"), icon: <DollarSign size={16} /> },
        ]}
      />
      {tab === "all" ? (
        <CustomerList onOpen={(id, detailTab) => setDetails({ id, tab: detailTab })} onEdit={canManage ? edit : undefined} />
      ) : (
        <ReceivablesList onOpen={(id) => setDetails({ id, tab: "credit" })} onPay={canManage ? pay : undefined} />
      )}

      {details && (
        <CustomerDialog
          key={details.id}
          customerId={details.id}
          initialTab={details.tab}
          onClose={() => setDetails(null)}
          onViewSale={onViewSale}
          onEdit={canManage ? edit : undefined}
          onPay={canManage ? pay : undefined}
          onConfigure={user?.role === "admin" ? (id, credit) => setTerms({ id, credit }) : undefined}
        />
      )}
      {payment && <PaymentDialog customerId={payment.id} owed={payment.owed} onClose={() => setPayment(null)} />}
      {terms && <CreditTermsDialog customerId={terms.id} credit={terms.credit} onClose={() => setTerms(null)} />}
      {form && (
        <CustomerForm
          customer={form.customer}
          onClose={() => setForm(null)}
          onSaved={(saved) => {
            setForm(null);
            setDetails({ id: saved.id, tab: "overview" });
          }}
        />
      )}
    </div>
  );
};
