import React, { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, RotateCcw, ShoppingCart } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n/i18nContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { creditApi } from "../services/api/credit";
import { systemApi } from "../services/api/system";
import { ApprovalDialog } from "./pos/ApprovalDialog";
import { CartLines } from "./pos/CartLines";
import { ControlledForm } from "./pos/ControlledForm";
import { CreditDialog, CreditSummary } from "./pos/Credit";
import { CustomerDialog, CustomerSection } from "./pos/CustomerSection";
import { InsuranceForm } from "./pos/InsuranceForm";
import { PaymentSection } from "./pos/PaymentSection";
import { ReceiptDialog } from "./pos/ReceiptDialog";
import { SearchPanel } from "./pos/SearchPanel";
import { ShiftBanner } from "./pos/ShiftBanner";
import { Totals } from "./pos/Totals";
import { cartTotals, needsPrescriptionCheck } from "./pos/cart";
import { useCart } from "./pos/useCart";
import { useCheckout } from "./pos/useCheckout";
import type { AddMedicine } from "./pos/useMedicineSearch";
import { useSaleDetails } from "./pos/useSaleDetails";
import "./pos/pos.css";

const Till: React.FC<{ userId: string }> = ({ userId }) => {
  const { t } = useI18n();
  const { warning } = useToast();
  const scanner = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState<"customer" | "clear" | null>(null);

  const cart = useCart(userId, (count) => warning(t("pos.linesDropped", { count })));
  const details = useSaleDetails(cart.lines.length === 0);
  const rules = useQuery({ queryKey: ["sellingRules", userId], queryFn: systemApi.sellingRules });
  const totals = cartTotals(cart.items, cart.discount, rules.data?.max_discount_percent);
  const customerId = cart.customer?.id;
  const credit = useQuery({
    queryKey: ["pos", "customerCredit", customerId],
    queryFn: () => creditApi.getCustomerCredit(customerId!),
    enabled: !!customerId,
  });
  const checkout = useCheckout(cart, details, totals, credit.data);

  const focusScanner = useCallback(() => {
    // Whoever is typing in a dialog keeps the keyboard
    if (!document.querySelector('[role="dialog"]')) scanner.current?.focus();
  }, []);

  const dialogOpen = !!(dialog || checkout.step || checkout.sale);
  useEffect(() => {
    if (!dialogOpen) focusScanner();
  }, [dialogOpen, focusScanner]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F2") return;
      e.preventDefault();
      focusScanner();
      if (document.activeElement === scanner.current) scanner.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusScanner]);

  const add: AddMedicine = (medicine, unit) => {
    if (checkout.isSending()) {
      warning(t("pos.waitForSale"));
      return false;
    }
    cart.add(medicine, unit);
    if (needsPrescriptionCheck(medicine)) details.setPrescriptionChecked(false);
    focusScanner();
    return true;
  };

  return (
    <div className="page">
      <PageHeader icon={<ShoppingCart size={28} />} title={t("pos.title")} subtitle={t("pos.subtitle")}>
        {cart.lines.length > 0 && (
          <Button variant="outline" size="sm" disabled={checkout.busy} onClick={() => setDialog("clear")} leftIcon={<RotateCcw size={15} />}>
            {t("pos.clearCart")}
          </Button>
        )}
        <span className="pos-shortcut">{t("pos.shortcuts.focus")}</span>
      </PageHeader>
      <ShiftBanner />

      <div className="pos-layout">
        <SearchPanel inputRef={scanner} onAdd={add} />
        <Card>
          <fieldset className="pos-cart" disabled={checkout.busy || cart.status === "loading"}>
            <div className="pos-cart-head">
              <h2>{t("pos.cart")}</h2>
              <Badge variant="info">{t("pos.cartItemsCount", { count: cart.lines.length })}</Badge>
            </div>
            {cart.status === "failed" && (
              <div className="notice notice-danger" role="alert">
                <span className="grow">{t("pos.cartNotLoaded")}</span>
                <Button type="button" variant="outline" size="sm" onClick={cart.retry}>
                  {t("common.retry")}
                </Button>
              </div>
            )}
            <CartLines cart={cart} />
            <CustomerSection customer={cart.customer} onChoose={() => setDialog("customer")} onRemove={() => cart.setCustomer(null)} />
            {checkout.schedules.length > 0 && (
              <ControlledForm
                schedules={checkout.schedules}
                customer={cart.customer}
                purchaser={details.purchaser}
                onChange={details.setPurchaser}
              />
            )}
            <PaymentSection payment={cart.payment} onChange={cart.setPayment}>
              {cart.payment === "credit" && (
                <CreditSummary customer={cart.customer} credit={credit.data} isLoading={credit.isLoading} total={totals.total} />
              )}
              {cart.payment === "insurance" && (
                <InsuranceForm
                  total={totals.total}
                  value={details.insurance}
                  onChange={(insurance) => {
                    details.setInsurance(insurance);
                    cart.forgetRequest();
                  }}
                />
              )}
            </PaymentSection>
            <Totals totals={totals} discount={cart.discount} onDiscount={cart.setDiscount} />
            {checkout.needsPrescription && (
              <label className="check notice notice-warning">
                <input
                  type="checkbox"
                  checked={details.prescriptionChecked}
                  onChange={(e) => details.setPrescriptionChecked(e.target.checked)}
                />
                {t("pos.prescriptionChecked")}
              </label>
            )}
            <Button size="lg" fullWidth onClick={checkout.start} disabled={!checkout.canStart} isLoading={checkout.busy} leftIcon={<CheckCircle2 size={20} />}>
              {checkout.busy ? t("pos.completingSale") : t("pos.completeSale")}
            </Button>
          </fieldset>
        </Card>
      </div>

      {dialog === "customer" && (
        <CustomerDialog
          onClose={() => setDialog(null)}
          onPick={(customer) => {
            cart.setCustomer(customer);
            setDialog(null);
          }}
        />
      )}
      {dialog === "clear" && (
        <Modal
          title={t("pos.clearCart")}
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setDialog(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  cart.clear();
                  setDialog(null);
                }}
              >
                {t("pos.clearCart")}
              </Button>
            </>
          }
        >
          {t("pos.clearCartConfirm")}
        </Modal>
      )}
      {checkout.step === "credit" && cart.customer && credit.data && (
        <CreditDialog
          customer={cart.customer}
          credit={credit.data}
          total={totals.total}
          onConfirm={checkout.confirmCredit}
          onClose={checkout.cancelStep}
        />
      )}
      {checkout.step === "approval" && (
        <ApprovalDialog error={checkout.approvalError} isBusy={checkout.busy} onApprove={checkout.approve} onClose={checkout.cancelStep} />
      )}
      {checkout.sale && <ReceiptDialog sale={checkout.sale} onClose={checkout.closeSale} />}
    </div>
  );
};

export const POS: React.FC = () => {
  const { user } = useAuth();
  return user && <Till key={user.id} userId={user.id} />;
};
