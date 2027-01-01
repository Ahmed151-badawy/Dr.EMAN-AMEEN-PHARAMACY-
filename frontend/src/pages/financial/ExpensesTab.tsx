import React, { useState } from "react";
import { Edit2, Plus, Search, Trash2 } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { useAuth } from "../../context/AuthContext";
import { FinancialSummary, financialApi } from "../../services/api/financial";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Expense } from "../../types";
import { DeleteExpenseDialog } from "./DeleteExpenseDialog";
import { ExpenseDialog } from "./ExpenseDialog";
import { TabHead } from "./TabHead";
import { Period } from "./period";
import { Amount } from "./shared/Amount";
import { PagedList } from "./shared/PagedList";
import { useDebounced } from "./shared/useDebounced";
import { usePagedQuery } from "./shared/usePagedQuery";
import { useExpenseCategories } from "./useExpenseCategories";

interface ExpensesTabProps {
  period: Period;
  summary: FinancialSummary | undefined;
  onAdd: () => void;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({ period, summary, onAdd }) => {
  const { t, language } = useI18n();
  const isAdmin = useAuth().user?.role === "admin";
  const { categories, nameOf } = useExpenseCategories();
  const [text, setText] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const search = useDebounced(text);
  const list = usePagedQuery(
    ["financial", "expenses", period.start_date, period.end_date, categoryId, search],
    (page) => financialApi.listExpenses({ ...period, category_id: categoryId, search, ...page })
  );

  return (
    <Card className="stack">
      <TabHead title={t("financial.expenses.title")} subtitle={t("financial.expenses.subtitle")}>
        {isAdmin && (
          <Button onClick={onAdd} leftIcon={<Plus size={16} />}>
            {t("financial.expenses.addExpense")}
          </Button>
        )}
      </TabHead>
      <div className="row row-wrap">
        <div className="grow fin-search">
          <Input
            placeholder={t("common.search")}
            aria-label={t("common.search")}
            value={text}
            onChange={(e) => setText(e.target.value)}
            leftIcon={<Search size={16} />}
          />
        </div>
        <select
          className="control fin-filter"
          aria-label={t("financial.expenses.category")}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">{t("financial.expenses.allCategories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {nameOf(c)}
            </option>
          ))}
        </select>
      </div>
      {summary && (
        <p className="small">
          {t("financial.expensesTotal")}: <strong><Amount value={summary.operating_expenses} /></strong>
        </p>
      )}
      <PagedList list={list} empty={t("financial.expenses.noExpenses")} rangeKey="financial.showing">
        {(rows) => (
          <table className="table">
            <thead>
              <tr>
                <th>{t("financial.expenses.expenseDate")}</th>
                <th>{t("financial.expenses.category")}</th>
                <th>{t("financial.expenses.description")}</th>
                <th>{t("financial.expenses.paymentMethod")}</th>
                <th className="num">{t("financial.expenses.amount")}</th>
                {isAdmin && <th>{t("common.actions")}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="fin-nowrap">{e.expense_date}</td>
                  <td>
                    <Badge>{(language === "ar" && e.category_name_ar) || e.category_name}</Badge>
                  </td>
                  <td>
                    <div className="strong">{e.description}</div>
                    {e.notes && <div className="small muted">{e.notes}</div>}
                  </td>
                  <td>{t(`financial.paymentMethods.${e.payment_method}`)}</td>
                  <td className="num strong">
                    <Amount value={e.amount} />
                  </td>
                  {isAdmin && (
                    <td className="fin-nowrap">
                      <button type="button" className="icon-button" aria-label={t("common.edit")} onClick={() => setEditing(e)}>
                        <Edit2 size={16} />
                      </button>
                      <button type="button" className="icon-button text-danger" aria-label={t("common.delete")} onClick={() => setDeleting(e)}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PagedList>
      {editing && <ExpenseDialog expense={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteExpenseDialog expense={deleting} onClose={() => setDeleting(null)} />}
    </Card>
  );
};
