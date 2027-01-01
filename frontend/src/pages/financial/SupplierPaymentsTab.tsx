import React from "react";
import { Plus } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { FinancialSummary, financialApi } from "../../services/api/financial";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { TabHead } from "./TabHead";
import { Period } from "./period";
import { Amount } from "./shared/Amount";
import { PagedList } from "./shared/PagedList";
import { usePagedQuery } from "./shared/usePagedQuery";

interface SupplierPaymentsTabProps {
  period: Period;
  summary: FinancialSummary | undefined;
  onAdd: () => void;
}

export const SupplierPaymentsTab: React.FC<SupplierPaymentsTabProps> = ({ period, summary, onAdd }) => {
  const { t } = useI18n();
  const list = usePagedQuery(["financial", "supplier-payments", period.start_date, period.end_date], (page) =>
    financialApi.listSupplierPayments({ ...period, ...page })
  );
  return (
    <Card className="stack">
      <TabHead title={t("financial.supplierPayments.title")} subtitle={t("financial.supplierPayments.subtitle")}>
        <Button onClick={onAdd} leftIcon={<Plus size={16} />}>
          {t("financial.supplierPayments.addPayment")}
        </Button>
      </TabHead>
      {summary && (
        <p className="small">
          {t("financial.paymentsTotal")}: <strong><Amount value={summary.supplier_payments} /></strong>
        </p>
      )}
      <PagedList list={list} empty={t("financial.supplierPayments.noPayments")} rangeKey="financial.showing">
        {(rows) => (
          <table className="table">
            <thead>
              <tr>
                <th>{t("financial.supplierPayments.paymentDate")}</th>
                <th>{t("financial.supplierPayments.supplier")}</th>
                <th>{t("financial.supplierPayments.paymentMethod")}</th>
                <th>{t("financial.supplierPayments.refNumber")}</th>
                <th>{t("financial.supplierPayments.notes")}</th>
                <th className="num">{t("financial.supplierPayments.amount")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="fin-nowrap">{p.payment_date}</td>
                  <td className="strong">{p.supplier_name || "—"}</td>
                  <td>
                    <Badge>{t(`financial.paymentMethods.${p.payment_method}`)}</Badge>
                  </td>
                  <td>{p.reference_number || "—"}</td>
                  <td className="muted">{p.notes || "—"}</td>
                  <td className="num strong">
                    <Amount value={p.amount} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PagedList>
    </Card>
  );
};
