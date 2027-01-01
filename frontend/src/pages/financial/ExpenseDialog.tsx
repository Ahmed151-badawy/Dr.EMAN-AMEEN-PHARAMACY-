import React, { useId, useState } from "react";
import { newRequestId } from "../../lib/requestId";
import { useI18n } from "../../i18n/i18nContext";
import { today } from "../../lib/format";
import { ExpenseCreatePayload, financialApi } from "../../services/api/financial";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Expense, FinancialPaymentMethod } from "../../types";
import { useSave } from "./shared/useSave";
import { useExpenseCategories } from "./useExpenseCategories";

const METHODS: FinancialPaymentMethod[] = ["cash", "card", "bank_transfer", "check", "other"];

/** Without an expense it records a new one. */
export const ExpenseDialog: React.FC<{ expense?: Expense; onClose: () => void }> = ({ expense, onClose }) => {
  const { t } = useI18n();
  const { categories, nameOf } = useExpenseCategories();
  const formId = useId();
  const choices = categories.filter((c) => c.is_active || c.id === expense?.category_id);
  const [requestId] = useState(newRequestId);
  const [form, setForm] = useState({
    category_id: expense?.category_id ?? "",
    amount: expense ? String(expense.amount) : "",
    expense_date: expense?.expense_date ?? today(),
    payment_method: expense?.payment_method ?? ("cash" as FinancialPaymentMethod),
    description: expense?.description ?? "",
    notes: expense?.notes ?? "",
  });
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const categoryId = form.category_id || choices[0]?.id || "";

  const save = useSave({
    run: (payload: ExpenseCreatePayload) => {
      if (!expense) return financialApi.createExpense({ ...payload, client_request_id: requestId });
      // The server refuses a stopped category, so an untouched one is not sent
      const { category_id, ...rest } = payload;
      return financialApi.updateExpense(expense.id, category_id === expense.category_id ? rest : payload);
    },
    message: t(expense ? "financial.alerts.expenseUpdated" : "financial.alerts.expenseCreated"),
    refresh: ["financial"],
    onSaved: onClose,
  });

  return (
    <Modal
      title={t(expense ? "financial.expenses.editExpense" : "financial.expenses.addExpense")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose}>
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
          save.mutate({ ...form, category_id: categoryId, amount: Number(form.amount) });
        }}
      >
        <Field label={t("financial.expenses.category")} required>
          <select value={categoryId} onChange={(e) => set({ category_id: e.target.value })} required>
            <option value="" disabled>
              {t("financial.selectCategory")}
            </option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {nameOf(c)}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid-2">
          <Field label={t("financial.expenses.amount")} required>
            <input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          </Field>
          <Field label={t("financial.expenses.expenseDate")} required>
            <input type="date" required value={form.expense_date} onChange={(e) => set({ expense_date: e.target.value })} />
          </Field>
        </div>
        <Field label={t("financial.expenses.paymentMethod")}>
          <select value={form.payment_method} onChange={(e) => set({ payment_method: e.target.value as FinancialPaymentMethod })}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`financial.paymentMethods.${m}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("financial.expenses.description")} required>
          <input
            required
            maxLength={255}
            placeholder={t("financial.expenses.descriptionPlaceholder")}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
        <Field label={t("financial.expenses.notes")}>
          <input
            maxLength={500}
            placeholder={t("financial.expenses.notesPlaceholder")}
            value={form.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </Field>
      </form>
    </Modal>
  );
};
