import React, { useState } from "react";
import { Edit2, Wallet } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime, num } from "../../lib/format";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { Supplier } from "../../types";
import { Amount } from "../financial/shared/Amount";
import { LoadError } from "../financial/shared/LoadError";
import { BalanceAmount } from "./BalanceAmount";
import { PaymentDialog } from "./PaymentDialog";
import { SupplierStatement, orderNumber } from "./balances";
import { useStatement } from "./useStatement";

const Statement: React.FC<{ statement: SupplierStatement; onPay: (orderId: string) => void }> = ({ statement, onPay }) => {
  const { t, language } = useI18n();
  const { balance, orders } = statement;
  return (
    <>
      <dl className="sup-figures">
        <div>
          <dt>{t("suppliers.openingBalance")}</dt>
          <dd><Amount value={balance.opening_balance} plain /></dd>
        </div>
        <div>
          <dt>{t("suppliers.goodsReceived")}</dt>
          <dd><Amount value={balance.received} /></dd>
        </div>
        <div>
          <dt>{t("suppliers.paid")}</dt>
          <dd><Amount value={-num(balance.paid)} plain /></dd>
        </div>
        <div className="sup-figures-balance">
          <dt>{t("suppliers.balance")}</dt>
          <dd><BalanceAmount value={balance.balance} /></dd>
        </div>
      </dl>
      <p className="small muted">{t("suppliers.importedNote")}</p>
      <h3>{t("suppliers.openOrders")}</h3>
      {orders.length === 0 ? (
        <p className="muted">{t("suppliers.noOpenOrders")}</p>
      ) : (
        <>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("suppliers.order")}</th>
                  <th className="num">{t("suppliers.goodsReceived")}</th>
                  <th className="num">{t("suppliers.paid")}</th>
                  <th className="num">{t("suppliers.remaining")}</th>
                  <th>{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.purchase_id}>
                    <td>
                      <bdi dir="ltr" className="strong">{orderNumber(o.purchase_id)}</bdi>
                      <div className="small muted">{dateTime(o.created_at, language)}</div>
                      {o.notes && <div className="small muted">{o.notes}</div>}
                    </td>
                    <td className="num"><Amount value={o.received} currency={false} /></td>
                    <td className="num"><Amount value={o.paid} currency={false} /></td>
                    <td className="num strong"><Amount value={o.remaining} currency={false} /></td>
                    <td>
                      <Button size="sm" variant="outline" onClick={() => onPay(o.purchase_id)}>
                        {t("suppliers.pay")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">{t("suppliers.unlinkedNote")}</p>
        </>
      )}
    </>
  );
};

interface StatementDialogProps {
  supplier: Supplier;
  onEdit: () => void;
  onClose: () => void;
}

export const StatementDialog: React.FC<StatementDialogProps> = ({ supplier, onEdit, onClose }) => {
  const { t } = useI18n();
  const statement = useStatement(supplier.id);
  // "" pays the supplier, not one order
  const [paying, setPaying] = useState<string | null>(null);
  return (
    <>
      <Modal
        wide
        onClose={onClose}
        title={
          <span className="row row-wrap">
            {supplier.name}
            <Badge variant={supplier.is_active ? "success" : "danger"}>
              {t(supplier.is_active ? "suppliers.active" : "suppliers.inactive")}
            </Badge>
          </span>
        }
        footer={
          <>
            <Button variant="outline" onClick={onEdit} leftIcon={<Edit2 size={16} />}>
              {t("suppliers.editSupplier")}
            </Button>
            <Button onClick={() => setPaying("")} leftIcon={<Wallet size={16} />}>
              {t("suppliers.recordPayment")}
            </Button>
          </>
        }
      >
        <div className="stack">
          <dl className="sup-contact">
            {(["contact_person", "phone", "email", "address"] as const).map((field) => (
              <div key={field}>
                <dt>{t(`suppliers.${field === "contact_person" ? "contactPerson" : field}`)}</dt>
                <dd>{supplier[field] || "—"}</dd>
              </div>
            ))}
          </dl>
          {statement.data ? (
            <Statement statement={statement.data} onPay={setPaying} />
          ) : statement.isError ? (
            <LoadError onRetry={() => statement.refetch()} />
          ) : (
            <Skeleton height="160px" />
          )}
        </div>
      </Modal>
      {paying !== null && <PaymentDialog supplier={supplier} orderId={paying} onClose={() => setPaying(null)} />}
    </>
  );
};
