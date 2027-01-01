import React, { useEffect, useState } from "react";
import { DollarSign, Edit2, Search, Users } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { useI18n } from "../../i18n/i18nContext";
import { customersApi } from "../../services/api/customers";
import type { Customer } from "../../types";
import { ListState } from "../sales/ListState";
import { Pager } from "../sales/Pager";
import { usePaged } from "../sales/usePaged";
import { CreditStatusBadge } from "./CreditStatusBadge";
import type { DetailTab } from "./CustomerDialog";

interface CustomerListProps {
  onOpen: (customerId: string, tab: DetailTab) => void;
  /** Left out when the user may not change customers */
  onEdit?: (customer: Customer) => void;
}

export const CustomerList: React.FC<CustomerListProps> = ({ onOpen, onEdit }) => {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const { query, rows, pager } = usePaged(["customers", "list", term], (range) =>
    customersApi.list({ q: term || undefined, ...range })
  );

  return (
    <section className="card-flat stack">
      <div className="cust-search">
        <Input
          type="search"
          aria-label={t("customers.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("customers.searchPlaceholder")}
          leftIcon={<Search size={18} />}
        />
      </div>
      <ListState
        query={query}
        isEmpty={rows.length === 0 && !pager.hasPrevious}
        emptyText={t("customers.emptyCustomers")}
        emptyIcon={<Users size={40} />}
      >
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("customers.name")}</th>
                <th>{t("customers.phone")}</th>
                <th>{t("customers.creditStatus")}</th>
                <th>{t("customers.address")}</th>
                <th className="num">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <button type="button" className="cust-name" onClick={() => onOpen(customer.id, "overview")}>
                      {customer.name}
                    </button>
                  </td>
                  <td>
                    <bdi dir="ltr">{customer.phone || "-"}</bdi>
                  </td>
                  <td>
                    <CreditStatusBadge status={customer.credit_status} />
                  </td>
                  <td className="muted">{customer.address || "-"}</td>
                  <td>
                    <div className="row row-end">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpen(customer.id, "credit")}
                        leftIcon={<DollarSign size={14} />}
                      >
                        {t("customers.creditWorkspace")}
                      </Button>
                      {onEdit && (
                        <Button size="sm" variant="outline" onClick={() => onEdit(customer)} leftIcon={<Edit2 size={14} />}>
                          {t("common.edit")}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </ListState>
    </section>
  );
};
