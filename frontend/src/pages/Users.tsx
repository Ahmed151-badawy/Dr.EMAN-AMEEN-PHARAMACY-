import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock, ShieldAlert, ShieldCheck, UserPlus, Users as UsersIcon } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/i18nContext";
import { usersApi } from "../services/api/users";
import type { User } from "../types";
import { ListState } from "./sales/ListState";
import { CreateUserDialog } from "./users/CreateUserDialog";
import { DeleteUserDialog } from "./users/DeleteUserDialog";
import { EditUserDialog } from "./users/EditUserDialog";
import { UserTable } from "./users/UserTable";
import "./users/users.css";

type Dialog = { kind: "create" } | { kind: "edit" | "delete"; user: User };

export const Users: React.FC = () => {
  const { t } = useI18n();
  const { user: currentUser } = useAuth();
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const isAdmin = currentUser?.role === "admin";
  const canManage = currentUser?.is_primary_admin === true;
  const query = useQuery({ queryKey: ["users", "list"], queryFn: () => usersApi.list(), enabled: isAdmin });
  const users = query.data ?? [];

  if (!isAdmin) {
    return (
      <section className="card-flat users-denied">
        <span className="users-denied-icon">
          <ShieldAlert size={28} />
        </span>
        <h2>{t("users.unauthorizedTitle")}</h2>
        <p className="muted">{t("users.unauthorizedDesc")}</p>
      </section>
    );
  }

  const close = () => setDialog(null);

  return (
    <div className="page">
      <PageHeader icon={<UsersIcon size={28} />} title={t("users.title")} subtitle={t("users.subtitle")}>
        {canManage ? (
          <Button onClick={() => setDialog({ kind: "create" })} leftIcon={<UserPlus size={18} />}>
            {t("users.addUser")}
          </Button>
        ) : (
          <Badge variant="warning" icon={<Lock size={14} />}>
            {t("users.primaryAdminRestricted")}
          </Badge>
        )}
      </PageHeader>

      <section className="card-flat stack">
        <div className="row row-between row-wrap">
          <span className="stat-label">{query.data && t("users.userCount", { count: users.length })}</span>
          {canManage && (
            <Badge variant="success" icon={<ShieldCheck size={14} />}>
              {t("users.primaryOwner")}
            </Badge>
          )}
        </div>
        <ListState
          query={query}
          isEmpty={users.length === 0}
          emptyText={t("users.emptyUsers")}
          emptyIcon={<UsersIcon size={40} />}
        >
          <UserTable
            users={users}
            canManage={canManage}
            currentUsername={currentUser?.username}
            onEdit={(user) => setDialog({ kind: "edit", user })}
            onDelete={(user) => setDialog({ kind: "delete", user })}
          />
        </ListState>
      </section>

      {dialog?.kind === "create" && <CreateUserDialog onClose={close} />}
      {dialog?.kind === "edit" && <EditUserDialog user={dialog.user} onClose={close} />}
      {dialog?.kind === "delete" && <DeleteUserDialog user={dialog.user} onClose={close} />}
    </div>
  );
};
