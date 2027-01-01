import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { useToast } from "../../context/ToastContext";
import { ApiError } from "../../services/api/client";
import { SaleCreate, SaleOut, salesApi } from "../../services/api/sales";
import type { CustomerCreditAccount } from "../../types";
import { CartTotals, insuranceSplit, needsPrescriptionCheck } from "./cart";
import { missingFields, schedulesIn } from "./controlled";
import type { Cart } from "./useCart";
import type { SaleDetails } from "./useSaleDetails";

type Approval = NonNullable<SaleCreate["approval"]>;

const CHANGED_BY_A_SALE = ["pos", "customers", "medicines", "dashboard", "sales", "inventory", "shifts", "insurance"];

export function useCheckout(cart: Cart, details: SaleDetails, totals: CartTotals, credit: CustomerCreditAccount | undefined) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const queryClient = useQueryClient();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"credit" | "approval" | null>(null);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [sale, setSale] = useState<SaleOut | null>(null);

  const schedules = schedulesIn(cart.items.map((i) => i.medicine));
  const needsPrescription = cart.items.some((i) => needsPrescriptionCheck(i.medicine));

  /** The first thing that stops this sale, in the cashier's language */
  const problem = (): string | null => {
    const missing = missingFields(schedules, details.purchaser, !!cart.customer);
    if (missing.length > 0) {
      return t("pos.controlledMissing", { fields: missing.map((f) => t(`pos.purchaserField.${f}`)).join(t("pos.listSeparator")) });
    }
    if (needsPrescription && !details.prescriptionChecked) return t("pos.prescriptionNotChecked");
    if (cart.payment === "insurance") {
      const { companyId, memberNumber, covered } = details.insurance;
      if (!companyId) return t("pos.insuranceCompanyMissing");
      if (!memberNumber.trim()) return t("pos.insuranceMemberMissing");
      if (!insuranceSplit(totals.total, covered).valid) return t("pos.insuranceAmountInvalid");
    }
    if (cart.payment === "credit") {
      if (!cart.customer) return t("pos.customerRequiredForCredit");
      if (!credit) return t("pos.creditNotLoaded");
    }
    return null;
  };

  const payload = (approval?: Approval): SaleCreate => {
    const { purchaser, insurance } = details;
    const sale: SaleCreate = {
      client_request_id: cart.requestId(),
      customer_id: cart.customer?.id ?? null,
      payment_method: cart.payment,
      discount: totals.discount,
      items: cart.items.map((i) => ({ medicine_id: i.medicineId, quantity: i.quantity, package_unit_id: i.unitId })),
      prescription_confirmed: needsPrescription && details.prescriptionChecked,
      approval,
    };
    if (schedules.length > 0) {
      sale.purchaser_name = purchaser.name.trim() || undefined;
      sale.purchaser_id_number = purchaser.idNumber.trim() || undefined;
      sale.purchaser_phone = purchaser.phone.trim() || undefined;
      sale.prescription_reference = purchaser.prescription.trim() || undefined;
      sale.doctor_name = purchaser.doctor.trim() || undefined;
    }
    if (cart.payment === "insurance") {
      sale.insurance = {
        company_id: insurance.companyId,
        member_number: insurance.memberNumber.trim(),
        approval_number: insurance.approvalNumber.trim() || null,
        covered_amount: insuranceSplit(totals.total, insurance.covered).covered.toFixed(2),
      };
    }
    return sale;
  };

  const showFailure = (reason: unknown, withApproval: boolean) => {
    const failure = reason instanceof ApiError ? reason : null;
    const message = failure?.message || t("common.somethingWentWrong");
    if (failure?.code === "discount_needs_approval") {
      setApprovalError(withApproval ? t("pos.approvalNotEnough") : null);
      setStep("approval");
      return;
    }
    if (withApproval && failure) {
      const inDialog =
        failure.status === 403 ? t("pos.approvalWrong")
        : failure.status === 429 ? t("pos.approvalTooMany")
        : failure.status === 0 || failure.status >= 500 ? message
        : null;
      if (inDialog) {
        setApprovalError(inDialog);
        return;
      }
    }
    setStep(null);
    error(message);
  };

  // Not a useMutation: its cache would keep the manager's password in memory
  const send = async (approval?: Approval) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setApprovalError(null);
    try {
      const saved = await salesApi.create(payload(approval));
      cart.clear();
      setStep(null);
      setSale(saved);
      success(t("pos.saleSuccess"));
      for (const key of CHANGED_BY_A_SALE) queryClient.invalidateQueries({ queryKey: [key] });
    } catch (reason) {
      showFailure(reason, approval !== undefined);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const approveOrSend = () => {
    if (!totals.needsApproval) return void send();
    setApprovalError(null);
    setStep("approval");
  };

  return {
    busy,
    /** Right now, also inside a callback that started before the sale did */
    isSending: () => sending.current,
    canStart: cart.status === "ready" && cart.items.length > 0 && totals.discountValid && !busy,
    schedules,
    needsPrescription,
    step,
    approvalError,
    sale,
    start: () => {
      const stop = problem();
      if (stop) error(stop);
      else if (cart.payment === "credit") setStep("credit");
      else approveOrSend();
    },
    confirmCredit: () => {
      setStep(null);
      approveOrSend();
    },
    approve: (approval: Approval) => void send(approval),
    cancelStep: () => {
      // While the sale is on its way the answer still needs this dialog
      if (!sending.current) setStep(null);
    },
    closeSale: () => setSale(null),
  };
}
