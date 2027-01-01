export type PurchaserField = "name" | "idNumber" | "prescription" | "doctor";
export type Schedule = "schedule_1" | "schedule_2" | "schedule_3" | "unscheduled_controlled";

export interface Purchaser {
  name: string;
  idNumber: string;
  phone: string;
  prescription: string;
  doctor: string;
}

/** Same table as CONTROLLED_SCHEDULE_POLICIES in app/modules/sales/controlled_policy.py */
const REQUIRED: Record<Schedule, PurchaserField[]> = {
  schedule_1: ["name", "idNumber", "prescription", "doctor"],
  schedule_2: ["name", "idNumber", "prescription"],
  schedule_3: ["name", "prescription"],
  unscheduled_controlled: ["name"],
};
const SCHEDULES = Object.keys(REQUIRED) as Schedule[];

interface MaybeControlled {
  is_controlled?: boolean;
  controlled_schedule?: string | null;
}

/** The schedules present, strictest first. A controlled medicine without a known schedule counts as unscheduled. */
export function schedulesIn(medicines: MaybeControlled[]): Schedule[] {
  const found = new Set(
    medicines
      .filter((m) => m.is_controlled)
      .map((m) => SCHEDULES.find((s) => s === m.controlled_schedule) ?? "unscheduled_controlled")
  );
  return SCHEDULES.filter((s) => found.has(s));
}

/** Every schedule's requirements apply together. */
export const requiredFields = (schedules: Schedule[]): PurchaserField[] =>
  REQUIRED.schedule_1.filter((field) => schedules.some((s) => REQUIRED[s].includes(field)));

/** A registered customer stands in for the purchaser's name. */
export const missingFields = (schedules: Schedule[], purchaser: Purchaser, hasCustomer: boolean): PurchaserField[] =>
  requiredFields(schedules).filter((field) => !purchaser[field].trim() && !(field === "name" && hasCustomer));
