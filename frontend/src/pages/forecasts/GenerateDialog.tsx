import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { forecastsApi } from "../../services/api/forecasts";
import type { ForecastMethod } from "../../types";

const METHODS: ForecastMethod[] = ["moving_average", "weighted_moving_average", "exponential_smoothing"];

export const GenerateDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useI18n();
  const { success, error } = useToast();
  const queryClient = useQueryClient();
  const formId = useId();
  const [method, setMethod] = useState<ForecastMethod>("moving_average");
  const [lookback, setLookback] = useState("30");
  const [leadTime, setLeadTime] = useState("7");

  const generate = useMutation({
    mutationFn: () =>
      forecastsApi.generate({
        method,
        lookback_days: Number(lookback),
        lead_time_days: Number(leadTime),
        horizon_days: 14,
      }),
    onSuccess: (result) => {
      success(
        t("forecasts.generateSuccess", {
          count: result.forecasts_generated,
          created: result.notifications_created,
          resolved: result.notifications_resolved,
        })
      );
      ["forecasts", "notifications", "dashboard"].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      onClose();
    },
    onError: (e) => error(e.message),
  });
  const close = () => !generate.isPending && onClose();

  return (
    <Modal
      title={t("forecasts.generateModalTitle")}
      onClose={close}
      footer={
        <>
          <Button variant="outline" disabled={generate.isPending} onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} isLoading={generate.isPending}>
            {t("forecasts.generate")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!generate.isPending) generate.mutate();
        }}
      >
        <p className="muted small">{t("forecasts.generateModalDesc")}</p>
        <Field label={t("forecasts.method")}>
          <select value={method} onChange={(e) => setMethod(e.target.value as ForecastMethod)}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`forecasts.methods.${m}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("forecasts.lookbackDays")}>
          <input type="number" required min="1" max="365" value={lookback} onChange={(e) => setLookback(e.target.value)} />
        </Field>
        <Field label={t("forecasts.leadTimeDays")}>
          <input type="number" required min="1" max="90" value={leadTime} onChange={(e) => setLeadTime(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
};
