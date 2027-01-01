import React from "react";
import { DollarSign } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import { creditApi } from "../../services/api/credit";
import { ListState } from "../sales/ListState";
import { Money } from "../sales/Money";
import { Pager } from "../sales/Pager";
import { usePaged } from "../sales/usePaged";
import { BalanceAmount } from "./BalanceAmount";
import { CreditStatusBadge } from "./CreditStatusBadge";

interface ReceivablesListProps {
  onOpen: (customerId: string) => void;
  /** Left out when the user may not take payments */
  onPay?: (customerId: string, owed: number) => void;
}

export const ReceivablesList: React.FC<ReceivablesListProps> = ({ onOpen, onPay }) => {
  const { t } = useI18n();
  const { query, rows, pager } = usePaged(["customers", "receivables"], creditApi.listReceivables);

  return (
    <section className="card-flat stack">
      <ListState
        query={query}
        isEmpty={rows.length === 0 && !pager.hasPrevious}
        emptyText={t("customers.noReceivables")}
        emptyIcon={<DollarSign size={40} />}
      >
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("customers.name")}</th>
                <th>{t("customers.phone")}</th>
                <th>{t("customers.creditStatus")}</th>
                <th className="num">{t("customers.outstandingBalance")}</th>
                <th className="num">{t("customers.creditLimit")}</th>
                <th className="num">{t("customers.availableCredit")}</th>
                {onPay && <th className="num">{t("common.actions")}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((account) => (
                <tr key={account.customer_id}>
                  <td>
                    <button type="button" className="cust-name" onClick={() => onOpen(account.customer_id)}>
                      {account.customer_name}
                    </button>
                  </td>
                  <td>
                    <bdi dir="ltr">{account.customer_phone || "-"}</bdi>
                  </td>
                  <td>
                    <CreditStatusBadge status={account.credit_status} />
                  </td>
                  <td className="num strong">
                    <BalanceAmount value={account.outstanding_balance} />
                  </td>
                  <td className="num">
                    <Money value={account.credit_limit} />
                  </td>
                  <td className="num strong">
                    <Money value={account.available_credit} />
                  </td>
                  {onPay && (
                    <td className="num">
                      {num(account.outstanding_balance) > 0 && (
                        <Button
                          size="sm"
                          onClick={() => onPay(account.customer_id, num(account.outstanding_balance))}
                          leftIcon={<DollarSign size={14} />}
                        >
                          {t("customers.recordPayment")}
                        </Button>
                      )}
                    </td>
                  )}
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
