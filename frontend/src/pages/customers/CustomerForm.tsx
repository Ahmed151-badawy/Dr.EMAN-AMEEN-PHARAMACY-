import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import type { Customer } from "../../types";
import { useSaveCustomer } from "./useCustomerActions";

interface CustomerFormProps {
  /** null adds a new customer */
  customer: Customer | null;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
}

export const CustomerForm: React.FC<CustomerFormProps> = ({ customer, onClose, onSaved }) => {
  const { t } = useI18n();
  const formId = useId();
  const [values, setValues] = useState({
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    date_of_birth: customer?.date_of_birth ?? "",
  });
  const save = useSaveCustomer(customer?.id, onSaved);
  const close = () => !save.isPending && onClose();
  const bind = (field: keyof typeof values) => ({
    value: values[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [field]: e.target.value }),
  });

  return (
    <Modal
      title={t(customer ? "customers.editCustomer" : "customers.addCustomer")}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={save.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={!values.name.trim()} isLoading={save.isPending}>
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
          if (!values.name.trim() || save.isPending) return;
          save.mutate({
            name: values.name.trim(),
            phone: values.phone.trim() || null,
            email: values.email.trim() || null,
            address: values.address.trim() || null,
            date_of_birth: values.date_of_birth || null,
          });
        }}
      >
        <Field required label={t("customers.name")}>
          <input required {...bind("name")} />
        </Field>
        <Field label={t("customers.phone")}>
          <input type="tel" placeholder={t("customers.phonePlaceholder")} {...bind("phone")} />
        </Field>
        <Field label={t("customers.email")}>
          <input type="email" placeholder="client@example.com" {...bind("email")} />
        </Field>
        <Field label={t("customers.address")}>
          <input {...bind("address")} />
        </Field>
        <Field label={t("customers.dob")}>
          <input type="date" {...bind("date_of_birth")} />
        </Field>
      </form>
    </Modal>
  );
};
