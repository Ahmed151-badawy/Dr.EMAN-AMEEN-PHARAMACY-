import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, Printer } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/i18nContext";
import { num, sumMoney } from "../../lib/format";
import { salesApi, SaleItemOut, SaleOut } from "../../services/api/sales";
import { printReceiptDocument } from "../../utils/receiptPrinter";
import { CancelSaleDialog } from "./CancelSaleDialog";
import { ListState } from "./ListState";
import { ReturnDialog } from "./ReturnDialog";
import { SaleDetails } from "./SaleDetails";
import { canCancelSale, receiptNumber } from "./rules";

function printSale(sale: SaleOut, cashierName: string | undefined, isArabic: boolean) {
  printReceiptDocument(
    {
      saleId: sale.id,
      createdAt: sale.created_at,
      customerName: sale.customer_name,
      cashierName: sale.user_full_name ?? cashierName,
      paymentMethod: sale.payment_method,
      items: sale.items.map((i) => ({
        medicineName: i.medicine_name,
        unitName: i.unit_name,
        quantity: i.quantity,
        unitPrice: num(i.unit_price),
        totalPrice: num(i.total_price),
      })),
      subtotal: sumMoney(sale.items.map((i) => i.total_price)),
      discount: num(sale.discount),
      totalAmount: num(sale.total_amount),
      insuranceCovered: num(sale.insurance_covered),
      cancelled: sale.status === "void",
    },
    { isArabic }
  );
}

/** One sale with what can be done to it: print, return a line, cancel. */
export const SaleDialog: React.FC<{ saleId: string; onClose: () => void }> = ({ saleId, onClose }) => {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const [returning, setReturning] = useState<SaleItemOut | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const query = useQuery({ queryKey: ["sales", "detail", saleId], queryFn: () => salesApi.get(saleId) });
  const sale = query.data;
  const canReturn = user?.role === "admin" || user?.role === "pharmacist" || user?.role === "cashier";

  return (
    <>
      <Modal
        wide
        title={t("sales.saleId", { id: receiptNumber(saleId) })}
        onClose={onClose}
        footer={
          <>
            {sale && canCancelSale(sale, user?.role) && (
              <Button variant="danger" onClick={() => setCancelling(true)} leftIcon={<Ban size={18} />}>
                {t("sales.cancelSale")}
              </Button>
            )}
            {sale && (
              <Button
                variant="outline"
                onClick={() => printSale(sale, user?.full_name, language === "ar")}
                leftIcon={<Printer size={18} />}
              >
                {t("pos.printReceipt")}
              </Button>
            )}
            <Button onClick={onClose}>{t("common.close")}</Button>
          </>
        }
      >
        <ListState query={query}>
          {sale && <SaleDetails sale={sale} onReturn={canReturn ? setReturning : undefined} />}
        </ListState>
      </Modal>
      {sale && returning && (
        <ReturnDialog item={returning} paymentMethod={sale.payment_method} onClose={() => setReturning(null)} />
      )}
      {cancelling && <CancelSaleDialog saleId={saleId} onClose={() => setCancelling(false)} />}
    </>
  );
};
