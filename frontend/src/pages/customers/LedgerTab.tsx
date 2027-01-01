import React from "react";
import { History } from "lucide-react";
import { Badge, BadgeVariant } from "../../components/ui/Badge";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import { creditApi } from "../../services/api/credit";
import type { CreditTransactionType } from "../../types";
import { ListState } from "../sales/ListState";
import { Money } from "../sales/Money";
import { Pager } from "../sales/Pager";
import { usePaged } from "../sales/usePaged";
import { BalanceAmount } from "./BalanceAmount";

const KINDS: Record<CreditTransactionType, { text: string; variant: BadgeVariant; addsToDebt: boolean }> = {
  credit_sale: { text: "customers.txTypeCreditSale", variant: "warning", addsToDebt: true },
  adjustment: { text: "customers.txTypeAdjustment", variant: "neutral", addsToDebt: true },
  payment: { text: "customers.txTypePayment", variant: "success", addsToDebt: false },
  return: { text: "customers.txTypeReturn", variant: "info", addsToDebt: false },
};

export const LedgerTab: React.FC<{ customerId: string }> = ({ customerId }) => {
  const { t, language } = useI18n();
  const { query, rows, pager } = usePaged(["customers", "creditTransactions", customerId], (range) =>
    creditApi.listCustomerTransactions(customerId, range)
  );
  return (
    <div className="stack">
      <h3 className="cust-heading">
        <History size={16} />
        {t("customers.creditTransactions")}
      </h3>
      <ListState
        query={query}
        isEmpty={rows.length === 0 && !pager.hasPrevious}
        emptyText={t("customers.noCreditTransactions")}
      >
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("customers.date")}</th>
                <th>{t("customers.transactionType")}</th>
                <th className="num">{t("customers.amount")}</th>
                <th className="num">{t("customers.balanceAfter")}</th>
                <th>{t("customers.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => {
                const kind = KINDS[entry.transaction_type];
                return (
                  <tr key={entry.id}>
                    <td>{dateTime(entry.created_at, language)}</td>
                    <td>
                      <Badge variant={kind.variant}>{t(kind.text)}</Badge>
                    </td>
                    <td className={`num strong ${kind.addsToDebt ? "text-danger" : "text-success"}`}>
                      <Money value={entry.amount} sign={kind.addsToDebt ? "+" : "-"} />
                    </td>
                    <td className="num strong">
                      {entry.balance_after === null ? "-" : <BalanceAmount value={entry.balance_after} />}
                    </td>
                    <td className="muted">{entry.notes || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </ListState>
    </div>
  );
};
