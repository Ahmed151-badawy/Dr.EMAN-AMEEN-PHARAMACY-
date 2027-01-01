import React, { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import type { User } from "../../types";
import { RoleField } from "./RoleField";
import { validPassword } from "./rules";
import { useUpdateUser } from "./useUserActions";

export const EditUserDialog: React.FC<{ user: User; onClose: () => void }> = ({ user, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const [form, setForm] = useState({
    full_name: user.full_name,
    role: user.role,
    is_active: user.is_active,
    password: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const update = useUpdateUser(onClose);
  const change = (part: Partial<typeof form>) => setForm((now) => ({ ...now, ...part }));
  const close = () => !update.isPending && onClose();
  const password = form.password.trim();
  const passwordOk = !password || validPassword(password);

  return (
    <Modal
      title={`${t("users.editModalTitle")} — ${user.username}`}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={update.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} isLoading={update.isPending}>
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
          if (!passwordOk || update.isPending) return;
          const { full_name, role, is_active } = form;
          update.mutate({ id: user.id, changes: { full_name, role, is_active, ...(password && { password }) } });
        }}
      >
        <p className="muted small">{t("users.editModalDesc")}</p>
        <Field required label={t("users.fullName")}>
          <input
            required
            maxLength={150}
            name="edit_staff_fullname"
            autoComplete="off"
            value={form.full_name}
            onChange={(e) => change({ full_name: e.target.value })}
          />
        </Field>
        <RoleField value={form.role} onChange={(role) => change({ role })} />
        <div className="stack-sm">
          <Field
            label={t("users.newPasswordOptional")}
            hint={t("users.passwordRuleShort")}
            error={submitted && !passwordOk && t("users.passwordInvalid")}
          >
            <input
              type="password"
              name="edit_staff_password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => change({ password: e.target.value })}
              placeholder="••••••••"
            />
          </Field>
          <div className="notice">{t("users.passwordLogsOut")}</div>
        </div>
        <label className="check">
          <input type="checkbox" checked={form.is_active} onChange={(e) => change({ is_active: e.target.checked })} />
          {form.is_active ? t("users.accountActive") : t("users.accountDisabled")}
        </label>
      </form>
    </Modal>
  );
};
