import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, User } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { customersApi } from "../../services/api/customers";
import type { Customer } from "../../types";

export const CustomerSection: React.FC<{ customer: Customer | null; onChoose: () => void; onRemove: () => void }> = ({
  customer,
  onChoose,
  onRemove,
}) => {
  const { t } = useI18n();
  return (
    <section className="pos-section">
      <div className="row row-between">
        <span className="pos-section-title">
          <User size={15} />
          {t("pos.customer")}
        </span>
        <button type="button" className={`pos-link${customer ? " text-danger" : ""}`} onClick={customer ? onRemove : onChoose}>
          {customer ? t("pos.walkIn") : t("pos.selectCustomer")}
        </button>
      </div>
      <div className="pos-customer">
        {customer ? (
          <>
            <span className="strong">{customer.name}</span>
            {customer.phone && <span className="pos-other-name">({customer.phone})</span>}
          </>
        ) : (
          <span className="muted">{t("pos.walkIn")}</span>
        )}
      </div>
    </section>
  );
};

export const CustomerDialog: React.FC<{ onPick: (customer: Customer) => void; onClose: () => void }> = ({ onPick, onClose }) => {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const { data: customers, isLoading } = useQuery({
    queryKey: ["pos", "customers", text],
    queryFn: () => customersApi.list({ q: text, limit: 20 }),
  });
  return (
    <Modal title={t("pos.selectCustomer")} onClose={onClose}>
      <div className="stack">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("pos.searchCustomerPlaceholder")}
          aria-label={t("pos.searchCustomerPlaceholder")}
          leftIcon={<Search size={18} />}
          autoComplete="off"
          autoFocus
        />
        <div className="pos-customers">
          {isLoading && <Skeleton height="50px" />}
          {customers?.map((c) => (
            <button key={c.id} type="button" className="pos-shelf-item" onClick={() => onPick(c)}>
              <span className="grow">
                <span className="pos-shelf-name">{c.name}</span>
                <span className="muted pos-tiny">{c.phone || t("pos.noPhone")}</span>
              </span>
              <span className="pos-link">{t("pos.choose")}</span>
            </button>
          ))}
          {customers?.length === 0 && <div className="empty">{t("common.noResults")}</div>}
        </div>
      </div>
    </Modal>
  );
};
