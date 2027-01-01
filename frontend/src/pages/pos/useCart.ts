import { useEffect, useMemo, useState } from "react";
import { useStored } from "../../lib/useStored";
import { newRequestId } from "../../lib/requestId";
import { ApiError } from "../../services/api/client";
import { medicinesApi } from "../../services/api/medicines";
import { customersApi } from "../../services/api/customers";
import { getDefaultDispenseUnit } from "../../utils/packaging";
import type { Customer, Medicine, MedicinePackageUnit, PaymentMethod } from "../../types";
import { CartLine, addLine, changeLineUnit, lineKey, lineStillSold, toItems } from "./cart";

/** Kept in the browser, so only ids: never names, phones or prescription data. */
interface StoredCart {
  lines: CartLine[];
  discount: string;
  customerId: string | null;
  payment: PaymentMethod;
  /**
   * Set when a checkout starts and dropped by any change. It is stored too: a cashier who refreshes
   * after a lost connection and tries again must not record the sale twice.
   */
  requestId: string | null;
}

const EMPTY: StoredCart = { lines: [], discount: "", customerId: null, payment: "cash", requestId: null };

const nullIfGone = <T,>(request: Promise<T>): Promise<T | null> =>
  request.catch((e) => {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  });

export function useCart(userId: string, onLinesDropped: (count: number) => void) {
  const key = `pos_cart_${userId}`;
  const [stored, setStored] = useStored<StoredCart>(key, EMPTY);
  const [medicines, setMedicines] = useState<Record<string, Medicine>>({});
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [status, setStatus] = useState<"loading" | "failed" | "ready">(() =>
    stored.lines.length > 0 || stored.customerId ? "loading" : "ready"
  );

  const change = (patch: (cart: StoredCart) => Partial<StoredCart>) =>
    setStored((cart) => ({ ...cart, ...patch(cart), requestId: null }));
  const changeLines = (edit: (lines: CartLine[]) => CartLine[]) => change((cart) => ({ lines: edit(cart.lines) }));

  useEffect(() => {
    if (status !== "loading") return;
    let cancelled = false;
    const ids = [...new Set(stored.lines.map((l) => l.medicineId))];
    Promise.all([
      Promise.all(ids.map((id) => nullIfGone(medicinesApi.get(id)))),
      stored.customerId ? nullIfGone(customersApi.get(stored.customerId)) : null,
    ])
      .then(([found, savedCustomer]) => {
        if (cancelled) return;
        const fresh = Object.fromEntries(found.flatMap((m) => (m ? [[m.id, m]] : [])));
        const dropped = new Set(stored.lines.filter((l) => !lineStillSold(l, fresh[l.medicineId])).map(lineKey));
        setMedicines((known) => ({ ...known, ...fresh }));
        setCustomer(savedCustomer);
        if (dropped.size > 0) {
          changeLines((lines) => lines.filter((l) => !dropped.has(lineKey(l))));
          onLinesDropped(dropped.size);
        }
        if (stored.customerId && !savedCustomer) change(() => ({ customerId: null }));
        setStatus("ready");
      })
      .catch(() => !cancelled && setStatus("failed"));
    return () => {
      cancelled = true;
    };
    // Runs once per loading phase, for the cart as it was saved
  }, [status]);

  return {
    lines: stored.lines,
    items: useMemo(() => toItems(stored.lines, medicines), [stored.lines, medicines]),
    discount: stored.discount,
    payment: stored.payment,
    customer,
    status,
    retry: () => setStatus("loading"),

    add: (medicine: Medicine, unit?: MedicinePackageUnit | null) => {
      const chosen = unit === undefined ? getDefaultDispenseUnit(medicine.package_units) : unit;
      setMedicines((known) => ({ ...known, [medicine.id]: medicine }));
      changeLines((lines) => addLine(lines, { medicineId: medicine.id, unitId: chosen?.id ?? null, quantity: 1 }));
    },
    setUnit: (lineId: string, unitId: string) => changeLines((lines) => changeLineUnit(lines, lineId, unitId)),
    setQuantity: (lineId: string, quantity: number) =>
      changeLines((lines) =>
        quantity > 0 ? lines.map((l) => (lineKey(l) === lineId ? { ...l, quantity } : l)) : lines.filter((l) => lineKey(l) !== lineId)
      ),
    setDiscount: (discount: string) => change(() => ({ discount })),
    setPayment: (payment: PaymentMethod) => payment !== stored.payment && change(() => ({ payment })),
    setCustomer: (chosen: Customer | null) => {
      setCustomer(chosen);
      change(() => ({ customerId: chosen?.id ?? null }));
    },

    /** The same id for every try of the same cart */
    requestId: (): string => {
      const id = stored.requestId ?? newRequestId();
      setStored((cart) => ({ ...cart, requestId: id }));
      return id;
    },
    forgetRequest: () => change(() => ({})),
    clear: () => {
      // Also works when the cashier has left the screen while the sale was being saved
      localStorage.removeItem(key);
      setStored((cart) => ({ ...EMPTY, payment: cart.payment }));
      setCustomer(null);
      setStatus("ready");
    },
  };
}

export type Cart = ReturnType<typeof useCart>;
