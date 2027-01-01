import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { financialApi } from "../../services/api/financial";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Expense } from "../../types";
import { Amount } from "./shared/Amount";
import { useSave } from "./shared/useSave";

export const DeleteExpenseDialog: React.FC<{ expense: Expense; onClose: () => void }> = ({ expense, onClose }) => {
  const { t } = useI18n();
  const remove = useSave({
    run: () => financialApi.deleteExpense(expense.id),
    message: t("financial.alerts.expenseDeleted"),
    refresh: ["financial"],
    onSaved: onClose,
  });
  return (
    <Modal
      title={t("financial.expenses.deleteExpense")}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(undefined)}>
            {t("common.delete")}
          </Button>
        </>
      }
    >
      <div className="stack-sm">
        <p>{t("financial.expenses.deleteConfirm")}</p>
        <p className="strong">
          {expense.description} · <Amount value={expense.amount} />
        </p>
      </div>
    </Modal>
  );
};
