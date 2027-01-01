import React from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Plus, Printer } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/i18nContext";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { creditApi } from "../../services/api/credit";
import type { SaleOut } from "../../services/api/sales";
import { dateTime, money, num, sumMoney } from "../../lib/format";
import { printReceiptDocument } from "../../utils/receiptPrinter";

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="row row-between">
    <span className="muted">{label}:</span>
    <span className="strong">{children}</span>
  </div>
);

export const ReceiptDialog: React.FC<{ sale: SaleOut; onClose: () => void }> = ({ sale, onClose }) => {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const creditCustomer = sale.payment_method === "credit" ? sale.customer_id : null;
  const credit = useQuery({
    queryKey: ["pos", "customerCredit", creditCustomer],
    queryFn: () => creditApi.getCustomerCredit(creditCustomer!),
    enabled: !!creditCustomer,
  });
  const insured = num(sale.insurance_covered);

  const print = () =>
    printReceiptDocument(
      {
        saleId: sale.id,
        createdAt: sale.created_at,
        customerName: sale.customer_name,
        cashierName: user?.full_name,
        paymentMethod: sale.payment_method,
        items: sale.items.map((i) => ({
          medicineName: i.medicine_name,
          quantity: i.quantity,
          unitPrice: num(i.unit_price),
          totalPrice: num(i.total_price),
          unitName: i.unit_name,
        })),
        subtotal: sumMoney(sale.items.map((i) => i.total_price)),
        discount: num(sale.discount),
        totalAmount: num(sale.total_amount),
        creditBalanceAfter: creditCustomer && credit.isSuccess ? num(credit.data.outstanding_balance) : undefined,
      },
      { isArabic: language === "ar" }
    );

  return (
    <Modal
      title={
        <span className="row text-success">
          <CheckCircle2 size={22} />
          {t("pos.saleSuccess")}
        </span>
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={print} isLoading={credit.isFetching} leftIcon={<Printer size={18} />}>
            {t("pos.printReceipt")}
          </Button>
          <Button onClick={onClose} leftIcon={<Plus size={18} />} autoFocus>
            {t("pos.newSale")}
          </Button>
        </>
      }
    >
      <div className="pos-box pos-receipt">
        <div className="muted">{t("pos.saleId", { id: sale.id.substring(0, 8).toUpperCase() })}</div>
        <Row label={t("pos.receiptDate")}>{dateTime(sale.created_at, language)}</Row>
        <Row label={t("pos.customer")}>{sale.customer_name || t("pos.walkIn")}</Row>
        <Row label={t("pos.paymentMethod")}>{t(`pos.${sale.payment_method}`)}</Row>
        <hr className="pos-rule" />
        {sale.items.map((item) => (
          <div key={item.id} className="row row-between">
            <span>
              {item.medicine_name} {item.unit_name ? `(${item.unit_name})` : ""} × {item.quantity}
            </span>
            <span className="num strong">{money(item.total_price)}</span>
          </div>
        ))}
        <hr className="pos-rule" />
        {num(sale.discount) > 0 && (
          <div className="row row-between text-danger">
            <span>{t("pos.discount")}:</span>
            <span className="num">-{money(sale.discount)}</span>
          </div>
        )}
        <div className="pos-total">
          <span>{t("pos.total")}</span>
          <span className="num">
            {money(sale.total_amount)} {t("common.egp")}
          </span>
        </div>
        {insured > 0 && (
          <>
            <Row label={t("pos.insurancePays")}>{money(insured)}</Row>
            <Row label={t("pos.customerPaysCash")}>{money(sumMoney([sale.total_amount, -insured]))}</Row>
          </>
        )}
      </div>
    </Modal>
  );
};
