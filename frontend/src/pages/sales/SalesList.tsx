import React, { useState } from "react";
import { FileText, Receipt, User } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import { href, navigate } from "../../lib/router";
import { salesApi } from "../../services/api/sales";
import { ListState } from "./ListState";
import { Money } from "./Money";
import { Pager } from "./Pager";
import { SaleStatusBadge } from "./SaleStatusBadge";
import { receiptNumber } from "./rules";
import { usePaged } from "./usePaged";

export const SalesList: React.FC = () => {
  const { t, language } = useI18n();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const { query, rows, pager } = usePaged(["sales", "list", fromDate, toDate], (range) =>
    salesApi.list({ from_date: fromDate || undefined, to_date: toDate || undefined, ...range })
  );

  return (
    <section className="card-flat stack">
      <div className="row row-wrap sale-filters">
        <Field label={t("sales.filterFromDate")}>
          <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} />
        </Field>
        <Field label={t("sales.filterToDate")}>
          <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} />
        </Field>
        {(fromDate || toDate) && (
          <Button
            variant="outline"
            onClick={() => {
              setFromDate("");
              setToDate("");
            }}
          >
            {t("sales.clearDates")}
          </Button>
        )}
      </div>

      <ListState
        query={query}
        isEmpty={rows.length === 0 && !pager.hasPrevious}
        emptyText={t("sales.emptySales")}
        emptyIcon={<Receipt size={40} />}
      >
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("sales.receipt")}</th>
                <th>{t("sales.date")}</th>
                <th>{t("sales.customer")}</th>
                <th>{t("sales.payment")}</th>
                <th className="num">{t("sales.total")}</th>
                <th>{t("sales.status")}</th>
                <th className="num">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((sale) => (
                <tr key={sale.id}>
                  <td>
                    <a className="sale-number" href={href("sales", sale.id)}>
                      <bdi dir="ltr">#{receiptNumber(sale.id)}</bdi>
                    </a>
                  </td>
                  <td className="muted">{dateTime(sale.created_at, language)}</td>
                  <td>
                    {sale.customer_name ? (
                      <span className="sale-customer">
                        <User size={14} />
                        {sale.customer_name}
                      </span>
                    ) : (
                      <span className="muted">{t("sales.walkIn")}</span>
                    )}
                  </td>
                  <td>{t(`sales.paymentMethods.${sale.payment_method}`)}</td>
                  <td className="num strong">
                    <Money value={sale.total_amount} />
                  </td>
                  <td>
                    <SaleStatusBadge status={sale.status} />
                  </td>
                  <td className="num">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate("sales", sale.id)}
                      leftIcon={<FileText size={14} />}
                    >
                      {t("sales.viewReceipt")}
                    </Button>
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
