import { num } from "../../lib/format";
import { ReceivePurchasePayload } from "../../services/api/purchases";
import { PurchaseItem } from "../../types";

export interface Arrival {
  arrived: boolean;
  quantity: string;
  expiry: string;
  batch: string;
}

/** A line gets its batch when it arrives */
export const isReceived = (item: PurchaseItem): boolean => !!item.batch_id;

export const newArrival = (item: PurchaseItem): Arrival => ({
  arrived: true,
  quantity: String(item.quantity),
  expiry: "", // read from the box, never guessed
  batch: "",
});

export const isValidQuantity = (arrival: Arrival, expected: number): boolean => {
  const quantity = num(arrival.quantity);
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= expected;
};

/** Something ordered is still missing after this delivery */
export const leavesRest = (waiting: PurchaseItem[], arrivalOf: (i: PurchaseItem) => Arrival): boolean =>
  waiting.some((i) => !arrivalOf(i).arrived || num(arrivalOf(i).quantity) < i.quantity);

/** null when nothing arrived or a line is filled in wrongly */
export function receivePayload(
  waiting: PurchaseItem[],
  arrivalOf: (i: PurchaseItem) => Arrival
): ReceivePurchasePayload | null {
  const arrived = waiting.filter((i) => arrivalOf(i).arrived);
  if (arrived.length === 0 || arrived.some((i) => !arrivalOf(i).expiry || !isValidQuantity(arrivalOf(i), i.quantity))) {
    return null;
  }
  return {
    items: arrived.map((i) => ({
      purchase_item_id: i.id,
      quantity: num(arrivalOf(i).quantity),
      expiry_date: arrivalOf(i).expiry,
      batch_number: arrivalOf(i).batch.trim() || null,
    })),
  };
}
