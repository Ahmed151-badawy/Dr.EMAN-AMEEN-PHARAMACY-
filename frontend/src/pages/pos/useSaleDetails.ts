import { useEffect, useState } from "react";
import type { Purchaser } from "./controlled";

export interface InsuranceDetails {
  companyId: string;
  memberNumber: string;
  approvalNumber: string;
  covered: string;
}

const NO_PURCHASER: Purchaser = { name: "", idNumber: "", phone: "", prescription: "", doctor: "" };
const NO_INSURANCE: InsuranceDetails = { companyId: "", memberNumber: "", approvalNumber: "", covered: "" };

/** Personal details of this one sale. They live in memory only and go when the cart is emptied. */
export function useSaleDetails(cartIsEmpty: boolean) {
  const [purchaser, setPurchaser] = useState(NO_PURCHASER);
  const [insurance, setInsurance] = useState(NO_INSURANCE);
  const [prescriptionChecked, setPrescriptionChecked] = useState(false);

  useEffect(() => {
    if (!cartIsEmpty) return;
    setPurchaser(NO_PURCHASER);
    setInsurance(NO_INSURANCE);
    setPrescriptionChecked(false);
  }, [cartIsEmpty]);

  return { purchaser, setPurchaser, insurance, setInsurance, prescriptionChecked, setPrescriptionChecked };
}

export type SaleDetails = ReturnType<typeof useSaleDetails>;
