import React, { useId, useState } from "react";
import { Plus } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { useAuth } from "../../context/AuthContext";
import { ExpenseCategoryCreatePayload, financialApi } from "../../services/api/financial";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabHead } from "./TabHead";
import { LoadError } from "./shared/LoadError";
import { useSave } from "./shared/useSave";
import { useExpenseCategories } from "./useExpenseCategories";

const CategoryDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [form, setForm] = useState({ name: "", name_ar: "", description: "" });
  const save = useSave({
    run: (payload: ExpenseCategoryCreatePayload) => financialApi.createCategory(payload),
    message: t("financial.alerts.categoryCreated"),
    refresh: ["financial"],
    onSaved: onClose,
  });
  return (
    <Modal
      title={t("financial.categories.addCategory")}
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
          save.mutate(form);
        }}
      >
        <Field label={t("financial.categories.nameEn")} required>
          <input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={t("financial.categories.nameAr")} required>
          <input required maxLength={100} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} />
        </Field>
        <Field label={t("financial.categories.description")}>
          <input maxLength={255} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
};

export const CategoriesTab: React.FC = () => {
  const { t } = useI18n();
  const isAdmin = useAuth().user?.role === "admin";
  const { categories, query } = useExpenseCategories();
  const [adding, setAdding] = useState(false);
  return (
    <Card className="stack">
      <TabHead title={t("financial.categories.title")} subtitle={t("financial.categories.subtitle")}>
        {isAdmin && (
          <Button onClick={() => setAdding(true)} leftIcon={<Plus size={16} />}>
            {t("financial.categories.addCategory")}
          </Button>
        )}
      </TabHead>
      {query.isLoading && <Skeleton height="120px" />}
      {query.isError && <LoadError onRetry={() => query.refetch()} />}
      {query.data && (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("financial.categories.nameEn")}</th>
                <th>{t("financial.categories.nameAr")}</th>
                <th>{t("financial.categories.description")}</th>
                <th>{t("financial.categories.status")}</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td className="strong">{c.name}</td>
                  <td className="strong">{c.name_ar}</td>
                  <td className="muted">{c.description || "—"}</td>
                  <td>
                    <Badge variant={c.is_active ? "success" : "neutral"}>
                      {t(c.is_active ? "financial.categories.active" : "financial.categories.inactive")}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && <CategoryDialog onClose={() => setAdding(false)} />}
    </Card>
  );
};
