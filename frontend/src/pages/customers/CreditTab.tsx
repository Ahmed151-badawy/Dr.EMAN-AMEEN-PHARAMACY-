import React, { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { DollarSign, Settings2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { num } from "../../lib/format";
import type { CustomerCreditAccount } from "../../types";
import { ListState } from "../sales/ListState";
import { Money } from "../sales/Money";
import { BalanceAmount } from "./BalanceAmount";
import { CreditStatusBadge } from "./CreditStatusBadge";
import { PayoutDialog } from "./PayoutDialog";
import { Tile } from "./Tile";

interface CreditTabProps {
  customerId: string;
  credit: UseQueryResult<CustomerCreditAccount>;
  onPay?: (owed: number) => void;
  onConfigure?: (credit: CustomerCreditAccount) => void;
}

export const CreditTab: React.FC<CreditTabProps> = ({ customerId, credit, onPay, onConfigure }) => {
  const { t } = useI18n();
  const account = credit.data;
  const [payout, setPayout] = useState<number | null>(null);
  return (
    <ListState query={credit}>
      {account && (
        <div className="stack">
          <div className="row row-wrap row-between">
            <div className="row row-wrap">
              <h3 className="cust-heading">
                <DollarSign size={18} />
                {t("customers.creditAccount")}
              </h3>
              <CreditStatusBadge status={account.credit_status} />
            </div>
            <div className="row row-wrap">
              {onPay && num(account.outstanding_balance) > 0 && (
                <Button
                  size="sm"
                  onClick={() => onPay(num(account.outstanding_balance))}
                  leftIcon={<DollarSign size={16} />}
                >
                  {t("customers.recordPayment")}
                </Button>
              )}
              {onPay && num(account.outstanding_balance) < 0 && (
                <Button size="sm" onClick={() => setPayout(-num(account.outstanding_balance))} leftIcon={<DollarSign size={16} />}>
                  {t("customers.payout")}
                </Button>
              )}
              {onConfigure && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onConfigure(account)}
                  leftIcon={<Settings2 size={16} />}
                >
                  {t("customers.configureCredit")}
                </Button>
              )}
            </div>
          </div>
          <div className="cust-tiles">
            <Tile label={t("customers.outstandingBalance")}>
              <BalanceAmount value={account.outstanding_balance} />
            </Tile>
            <Tile label={t("customers.creditLimit")}>
              <Money value={account.credit_limit} />
            </Tile>
            <Tile label={t("customers.availableCredit")}>
              <Money value={account.available_credit} />
            </Tile>
            <Tile label={t("customers.paymentTerms")}>
              {account.payment_terms_days
                ? t("customers.paymentTermsDays", { days: account.payment_terms_days })
                : "-"}
            </Tile>
          </div>
          {payout !== null && <PayoutDialog customerId={customerId} owed={payout} onClose={() => setPayout(null)} />}
        </div>
      )}
    </ListState>
  );
};
