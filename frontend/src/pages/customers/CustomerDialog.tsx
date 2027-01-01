import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, Edit2, History, Mail, MapPin, Phone, Receipt, Users } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { creditApi } from "../../services/api/credit";
import { customersApi } from "../../services/api/customers";
import type { Customer, CustomerCreditAccount } from "../../types";
import { ListState } from "../sales/ListState";
import { CreditTab } from "./CreditTab";
import { LedgerTab } from "./LedgerTab";
import { OverviewTab } from "./OverviewTab";
import { PaymentsTab } from "./PaymentsTab";
import { Tabs } from "./Tabs";

export type DetailTab = "overview" | "credit" | "transactions" | "payments";

interface CustomerDialogProps {
  customerId: string;
  initialTab: DetailTab;
  onClose: () => void;
  onViewSale?: (saleId: string) => void;
  /** These are left out when the user's role does not allow them */
  onEdit?: (customer: Customer) => void;
  onPay?: (customerId: string, owed: number) => void;
  onConfigure?: (customerId: string, credit: CustomerCreditAccount) => void;
}

export const CustomerDialog: React.FC<CustomerDialogProps> = ({
  customerId,
  initialTab,
  onClose,
  onViewSale,
  onEdit,
  onPay,
  onConfigure,
}) => {
  const { t } = useI18n();
  const [tab, setTab] = useState(initialTab);
  const profile = useQuery({
    queryKey: ["customers", "profile", customerId],
    queryFn: () => customersApi.get(customerId),
  });
  const credit = useQuery({
    queryKey: ["customers", "credit", customerId],
    queryFn: () => creditApi.getCustomerCredit(customerId),
  });
  const customer = profile.data;
  const pay = onPay && ((owed: number) => onPay(customerId, owed));

  return (
    <Modal
      wide
      title={customer?.name ?? t("customers.customerDetails")}
      onClose={onClose}
      footer={
        <>
          {customer && onEdit && (
            <Button variant="outline" onClick={() => onEdit(customer)} leftIcon={<Edit2 size={16} />}>
              {t("customers.editCustomer")}
            </Button>
          )}
          <Button onClick={onClose}>{t("common.close")}</Button>
        </>
      }
    >
      <ListState query={profile}>
        <div className="stack">
          {customer && <Contact customer={customer} />}
          <Tabs<DetailTab>
            selected={tab}
            onSelect={setTab}
            tabs={[
              { key: "overview", label: t("customers.overview"), icon: <Users size={15} /> },
              { key: "credit", label: t("customers.creditWorkspace"), icon: <DollarSign size={15} /> },
              { key: "transactions", label: t("customers.creditTransactions"), icon: <History size={15} /> },
              { key: "payments", label: t("customers.paymentHistory"), icon: <Receipt size={15} /> },
            ]}
          />
          {tab === "overview" && <OverviewTab customerId={customerId} onViewSale={onViewSale} />}
          {tab === "credit" && (
            <CreditTab
              customerId={customerId}
              credit={credit}
              onPay={pay}
              onConfigure={onConfigure && ((account) => onConfigure(customerId, account))}
            />
          )}
          {tab === "transactions" && <LedgerTab customerId={customerId} />}
          {tab === "payments" && (
            <PaymentsTab customerId={customerId} owed={credit.data?.outstanding_balance} onPay={pay} />
          )}
        </div>
      </ListState>
    </Modal>
  );
};

const Contact: React.FC<{ customer: Customer }> = ({ customer }) => {
  const { t } = useI18n();
  const lines = [
    { label: t("customers.phone"), value: customer.phone, icon: <Phone size={13} /> },
    { label: t("customers.email"), value: customer.email, icon: <Mail size={13} /> },
    { label: t("customers.address"), value: customer.address, icon: <MapPin size={13} /> },
  ].filter((line) => line.value);
  return (
    <div className="row">
      <div className="cust-avatar" aria-hidden="true">
        {customer.name.charAt(0).toUpperCase()}
      </div>
      <div className="row row-wrap small muted">
        {lines.map((line) => (
          <span key={line.label} className="cust-contact" title={line.label}>
            {line.icon}
            <bdi>{line.value}</bdi>
          </span>
        ))}
      </div>
    </div>
  );
};
