import React, { useId, useState } from "react";
import { useI18n } from "../../i18n/i18nContext";
import { useAuth } from "../../context/AuthContext";
import { num } from "../../lib/format";
import { ApiError } from "../../services/api/client";
import { suppliersApi } from "../../services/api/suppliers";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Supplier } from "../../types";
import { useSave } from "../financial/shared/useSave";

/** Without a supplier it adds a new one. */
export const SupplierFormDialog: React.FC<{ supplier?: Supplier; onClose: () => void }> = ({ supplier, onClose }) => {
  const { t } = useI18n();
  const isAdmin = useAuth().user?.role === "admin";
  const formId = useId();
  const [form, setForm] = useState({
    name: supplier?.name ?? "",
    contact_person: supplier?.contact_person ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    is_active: supplier?.is_active ?? true,
    opening_balance: supplier?.opening_balance ?? "0.00",
  });
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });

  const save = useSave({
    run: () => {
      const details = {
        name: form.name.trim(),
        contact_person: form.contact_person.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        is_active: form.is_active,
      };
      if (!supplier) return suppliersApi.create(details);
      const changed = isAdmin && num(form.opening_balance) !== num(supplier.opening_balance);
      return suppliersApi.update(supplier.id, {
        ...details,
        ...(changed && { opening_balance: num(form.opening_balance).toFixed(2) }),
      });
    },
    message: t("suppliers.saveSuccess"),
    refresh: ["suppliers"],
    onSaved: onClose,
    errorText: (err) =>
      err instanceof ApiError && err.status === 400 ? t("suppliers.duplicatePhoneError") : err.message,
  });

  return (
    <Modal
      title={t(supplier ? "suppliers.editSupplier" : "suppliers.addSupplier")}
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
          save.mutate(undefined);
        }}
      >
        <Field label={t("suppliers.name")} required>
          <input required maxLength={150} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label={t("suppliers.contactPerson")}>
          <input maxLength={150} value={form.contact_person} onChange={(e) => set({ contact_person: e.target.value })} />
        </Field>
        <Field label={t("suppliers.phone")}>
          <input type="tel" maxLength={30} placeholder="0223456789" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label={t("suppliers.email")}>
          <input type="email" placeholder="sales@vendor.com" value={form.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label={t("suppliers.address")}>
          <input maxLength={255} value={form.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        {supplier && isAdmin && (
          <Field label={t("suppliers.openingBalance")} hint={t("suppliers.openingBalanceHint")}>
            <input type="number" step="0.01" value={form.opening_balance} onChange={(e) => set({ opening_balance: e.target.value })} />
          </Field>
        )}
        <label className="check">
          <input type="checkbox" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
          {t("suppliers.active")}
        </label>
      </form>
    </Modal>
  );
};
