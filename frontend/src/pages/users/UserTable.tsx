import React from "react";
import { Check, Edit2, PowerOff, ShieldCheck, Trash2, User as UserIcon } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import type { User } from "../../types";
import { useUpdateUser } from "./useUserActions";

interface UserTableProps {
  users: User[];
  canManage: boolean;
  currentUsername?: string;
  onEdit: (user: User) => void;
  onDelete: (user: User) => void;
}

export const UserTable: React.FC<UserTableProps> = ({ users, canManage, currentUsername, onEdit, onDelete }) => {
  const { t } = useI18n();
  const update = useUpdateUser();

  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>{t("users.username")}</th>
            <th>{t("users.fullName")}</th>
            <th>{t("users.role")}</th>
            <th>{t("users.designation")}</th>
            <th>{t("users.status")}</th>
            {canManage && <th className="num">{t("common.actions")}</th>}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className={user.is_primary_admin ? "users-owner" : undefined}>
              <td>
                <div className="row">
                  <span className="users-avatar">
                    <UserIcon size={16} />
                  </span>
                  <span className="strong">{user.username}</span>
                  {user.username === currentUsername && <span className="users-you">{t("users.you")}</span>}
                </div>
              </td>
              <td>{user.full_name}</td>
              <td>
                <Badge variant={user.role === "admin" ? "warning" : "info"}>{t(`roles.${user.role}`)}</Badge>
              </td>
              <td>
                {user.is_primary_admin ? (
                  <Badge variant="success" icon={<ShieldCheck size={13} />}>
                    {t("users.primaryOwner")}
                  </Badge>
                ) : (
                  <span className="muted">{t("users.staffMember")}</span>
                )}
              </td>
              <td>
                <Badge variant={user.is_active ? "success" : "danger"}>
                  {user.is_active ? t("users.active") : t("users.inactive")}
                </Badge>
              </td>
              {canManage && (
                <td>
                  {user.is_primary_admin ? (
                    <div className="row-end row muted small">{t("users.ownerProtected")}</div>
                  ) : (
                    <div className="row row-end">
                      <Button size="sm" variant="outline" onClick={() => onEdit(user)} leftIcon={<Edit2 size={14} />}>
                        {t("common.edit")}
                      </Button>
                      <Button
                        size="sm"
                        variant={user.is_active ? "ghost" : "primary"}
                        onClick={() => update.mutate({ id: user.id, changes: { is_active: !user.is_active } })}
                        isLoading={update.isPending}
                        leftIcon={user.is_active ? <PowerOff size={14} /> : <Check size={14} />}
                      >
                        {user.is_active ? t("users.inactive") : t("users.active")}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => onDelete(user)}
                        leftIcon={<Trash2 size={14} />}
                        title={t("users.deleteTitle")}
                      >
                        {t("common.delete")}
                      </Button>
                    </div>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
