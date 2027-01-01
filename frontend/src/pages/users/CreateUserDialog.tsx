import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import type { UserCreatePayload } from "../../services/api/users";
import { RoleField } from "./RoleField";
import { validPassword, validUsername } from "./rules";
import { useCreateUser } from "./useUserActions";

export const CreateUserDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [form, setForm] = useState<UserCreatePayload>({ username: "", full_name: "", password: "", role: "cashier" });
  const [submitted, setSubmitted] = useState(false);
  const create = useCreateUser(onClose);
  const change = (part: Partial<UserCreatePayload>) => setForm((now) => ({ ...now, ...part }));
  const close = () => !create.isPending && onClose();
  const usernameOk = validUsername(form.username);
  const passwordOk = validPassword(form.password);

  return (
    <Modal
      title={t("users.createModalTitle")}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={create.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} isLoading={create.isPending}>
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
          setSubmitted(true);
          if (usernameOk && passwordOk && !create.isPending) create.mutate(form);
        }}
      >
        <p className="muted small">{t("users.createModalDesc")}</p>
        <Field
          required
          label={t("users.username")}
          hint={t("users.usernameRule")}
          error={submitted && !usernameOk && t("users.usernameInvalid")}
        >
          <input
            required
            name="new_staff_username"
            autoComplete="off"
            value={form.username}
            onChange={(e) => change({ username: e.target.value })}
            placeholder={t("users.usernameExample")}
          />
        </Field>
        <Field required label={t("users.fullName")}>
          <input
            required
            maxLength={150}
            name="new_staff_fullname"
            autoComplete="off"
            value={form.full_name}
            onChange={(e) => change({ full_name: e.target.value })}
            placeholder={t("users.fullNameExample")}
          />
        </Field>
        <Field
          required
          label={t("users.password")}
          hint={t("users.passwordRule")}
          error={submitted && !passwordOk && t("users.passwordInvalid")}
        >
          <input
            required
            type="password"
            name="new_staff_password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => change({ password: e.target.value })}
            placeholder="••••••••"
          />
        </Field>
        <RoleField value={form.role} onChange={(role) => change({ role })} />
      </form>
    </Modal>
  );
};
