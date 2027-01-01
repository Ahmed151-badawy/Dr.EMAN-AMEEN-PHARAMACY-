import React, { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { newRequestId } from "../../lib/requestId";
import { useI18n } from "../../i18n/i18nContext";
import { money, today } from "../../lib/format";
import { SupplierPaymentCreatePayload, financialApi } from "../../services/api/financial";
import { suppliersApi } from "../../services/api/suppliers";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { FinancialPaymentMethod } from "../../types";
import { useSave } from "../financial/shared/useSave";
import { amountDue, orderNumber } from "./balances";
import { useStatement } from "./useStatement";

const METHODS: FinancialPaymentMethod[] = ["bank_transfer", "cash", "check", "card", "other"];

interface PaymentDialogProps {
  /** Left out, the user picks the supplier */
  supplier?: { id: string; name: string };
  orderId?: string;
  onClose: () => void;
}

export const PaymentDialog: React.FC<PaymentDialogProps> = ({ supplier, orderId = "", onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [supplierId, setSupplierId] = useState(supplier?.id ?? "");
  const [order, setOrder] = useState(orderId);
  // null until the user types: the amount then follows what is owed
  const [requestId] = useState(newRequestId);
  const [typed, setTyped] = useState<string | null>(null);
  const [form, setForm] = useState({
    payment_date: today(),
    payment_method: "bank_transfer" as FinancialPaymentMethod,
    reference_number: "",
    notes: "",
  });
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const { data: statement } = useStatement(supplierId);
  const { data: suppliers = [] } = useQuery({
    queryKey: ["suppliers", "choices"],
    queryFn: () => suppliersApi.list({ active_only: true, limit: 500 }),
    enabled: !supplier,
  });
  const due = amountDue(statement, order);
  const amount = typed ?? due;

  const save = useSave({
    run: (payload: SupplierPaymentCreatePayload) => financialApi.createSupplierPayment(payload),
    message: t("financial.alerts.paymentCreated"),
    refresh: ["financial", "suppliers"],
    onSaved: onClose,
  });

  return (
    <Modal
      title={supplier ? `${t("financial.supplierPayments.addPayment")}: ${supplier.name}` : t("financial.supplierPayments.addPayment")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} isLoading={save.isPending}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ ...form, client_request_id: requestId, supplier_id: supplierId, purchase_id: order || null, amount: Number(amount) });
        }}
      >
        {!supplier && (
          <Field label={t("financial.supplierPayments.supplier")} required>
            <select
              required
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setOrder("");
                setTyped(null);
              }}
            >
              <option value="" disabled>
                {t("financial.supplierPayments.selectSupplier")}
              </option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label={t("financial.supplierPayments.purchaseOrder")}>
          <select
            value={order}
            disabled={!statement}
            onChange={(e) => {
              setOrder(e.target.value);
              setTyped(null);
            }}
          >
            <option value="">{t("suppliers.noOrder")}</option>
            {statement?.orders.map((o) => (
              <option key={o.purchase_id} value={o.purchase_id}>
                {t("suppliers.orderChoice", {
                  number: orderNumber(o.purchase_id),
                  date: o.created_at.slice(0, 10),
                  amount: money(o.remaining),
                })}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid-2">
          <Field
            label={t("financial.supplierPayments.amount")}
            required
            hint={statement && (due ? t("suppliers.leftToPay", { amount: money(due) }) : t("suppliers.nothingOwed"))}
          >
            <input type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <Field label={t("financial.supplierPayments.paymentDate")} required>
            <input type="date" required value={form.payment_date} onChange={(e) => set({ payment_date: e.target.value })} />
          </Field>
        </div>
        <Field label={t("financial.supplierPayments.paymentMethod")}>
          <select value={form.payment_method} onChange={(e) => set({ payment_method: e.target.value as FinancialPaymentMethod })}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`financial.paymentMethods.${m}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("financial.supplierPayments.refNumber")}>
          <input maxLength={100} value={form.reference_number} onChange={(e) => set({ reference_number: e.target.value })} />
        </Field>
        <Field label={t("financial.supplierPayments.notes")}>
          <input maxLength={500} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
};
