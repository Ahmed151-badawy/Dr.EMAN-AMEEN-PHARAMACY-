import React from "react";
import { DollarSign, Receipt } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime, num } from "../../lib/format";
import { creditApi } from "../../services/api/credit";
import { ListState } from "../sales/ListState";
import { Money } from "../sales/Money";
import { Pager } from "../sales/Pager";
import { usePaged } from "../sales/usePaged";
import { PAYMENT_METHOD_KEYS } from "./paymentMethods";

interface PaymentsTabProps {
  customerId: string;
  owed: number | undefined;
  onPay?: (owed: number) => void;
}

export const PaymentsTab: React.FC<PaymentsTabProps> = ({ customerId, owed, onPay }) => {
  const { t, language } = useI18n();
  const { query, rows, pager } = usePaged(["customers", "payments", customerId], (range) =>
    creditApi.listCustomerPayments(customerId, range)
  );
  return (
    <div className="stack">
      <div className="row row-wrap row-between">
        <h3 className="cust-heading">
          <Receipt size={16} />
          {t("customers.paymentHistory")}
        </h3>
        {onPay && num(owed) > 0 && (
          <Button size="sm" onClick={() => onPay(num(owed))} leftIcon={<DollarSign size={14} />}>
            {t("customers.recordPayment")}
          </Button>
        )}
      </div>
      <ListState query={query} isEmpty={rows.length === 0 && !pager.hasPrevious} emptyText={t("customers.noPayments")}>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("customers.date")}</th>
                <th className="num">{t("customers.amount")}</th>
                <th>{t("customers.paymentMethod")}</th>
                <th>{t("customers.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((payment) => (
                <tr key={payment.id}>
                  <td>{dateTime(payment.created_at, language)}</td>
                  <td className="num strong text-success">
                    <Money value={payment.amount} />
                  </td>
                  <td>
                    <Badge variant="success">{t(PAYMENT_METHOD_KEYS[payment.payment_method])}</Badge>
                  </td>
                  <td className="muted">{payment.notes || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </ListState>
    </div>
  );
};
