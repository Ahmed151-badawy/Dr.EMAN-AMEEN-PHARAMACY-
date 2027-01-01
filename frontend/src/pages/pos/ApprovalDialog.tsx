import React, { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "../../i18n/i18nContext";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";

interface ApprovalDialogProps {
  error: string | null;
  isBusy: boolean;
  onApprove: (approval: { username: string; password: string }) => void;
  onClose: () => void;
}

/** A manager types their own login to allow a larger discount. It is sent once and kept nowhere. */
export const ApprovalDialog: React.FC<ApprovalDialogProps> = ({ error, isBusy, onApprove, onClose }) => {
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  useEffect(() => {
    if (!error) return;
    setPassword("");
    passwordRef.current?.focus();
  }, [error, isBusy]);

  return (
    <Modal
      title={t("pos.approvalTitle")}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} isLoading={isBusy} disabled={!username.trim() || !password}>
            {t("pos.approve")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (username.trim() && password) onApprove({ username: username.trim(), password });
        }}
      >
        <p className="muted">{t("pos.approvalText")}</p>
        {error && (
          <div className="notice notice-danger" role="alert">
            {error}
          </div>
        )}
        <Field label={t("pos.approvalUsername")} required>
          <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={50} autoComplete="off" />
        </Field>
        <Field label={t("pos.approvalPassword")} required>
          <input
            ref={passwordRef}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={72}
            autoComplete="off"
          />
        </Field>
      </form>
    </Modal>
  );
};
