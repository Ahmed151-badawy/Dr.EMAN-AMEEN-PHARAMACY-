import React from "react";
import { Field } from "../../components/ui/Field";
import { useI18n } from "../../i18n/i18nContext";
import type { UserRole } from "../../types";

const ROLES: UserRole[] = ["cashier", "pharmacist", "inventory_manager", "admin"];

export const RoleField: React.FC<{ value: UserRole; onChange: (role: UserRole) => void }> = ({ value, onChange }) => {
  const { t } = useI18n();
  return (
    <Field required label={t("users.role")}>
      <select required value={value} onChange={(e) => onChange(e.target.value as UserRole)}>
        {ROLES.map((role) => (
          <option key={role} value={role}>
            {t(`roles.${role}`)}
          </option>
        ))}
      </select>
    </Field>
  );
};
