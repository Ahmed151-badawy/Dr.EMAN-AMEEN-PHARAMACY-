import React, { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { useToast } from "../../context/ToastContext";
import { sumMoney } from "../../lib/format";
import { PurchaseCreatePayload, purchasesApi } from "../../services/api/purchases";
import { suppliersApi } from "../../services/api/suppliers";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Amount } from "../financial/shared/Amount";
import { useSave } from "../financial/shared/useSave";
import { OrderLineRow } from "./OrderLineRow";
import { emptyLine, lineTotal, orderItems } from "./order";

export const CreateDialog: React.FC<{ onCreated: (id: string) => void; onClose: () => void }> = ({ onCreated, onClose }) => {
  const { t } = useI18n();
  const { error } = useToast();
  const formId = useId();
  const [supplierId, setSupplierId] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState([emptyLine(0)]);
  const { data: suppliers = [] } = useQuery({
    queryKey: ["suppliers", "choices"],
    queryFn: () => suppliersApi.list({ active_only: true, limit: 500 }),
  });
  const create = useSave({
    run: (payload: PurchaseCreatePayload) => purchasesApi.create(payload),
    message: t("purchases.orderPlacedSuccess"),
    refresh: ["purchases"],
    onSaved: (purchase) => onCreated(purchase.id),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const items = orderItems(lines);
    if (!items) return error(t("purchases.selectValidMed"));
    create.mutate({ supplier_id: supplierId || null, notes: notes.trim() || null, items });
  };

  return (
    <Modal
      wide
      title={t("purchases.newPurchase")}
      onClose={onClose}
      footer={
        <>
          <span className="grow pur-total">
            {t("purchases.total")}: <Amount value={sumMoney(lines.map(lineTotal))} />
          </span>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={formId} isLoading={create.isPending}>
            {t("purchases.saveOrder")}
          </Button>
        </>
      }
    >
      <form id={formId} className="stack" onSubmit={submit}>
        <Field label={t("purchases.supplier")}>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">{t("purchases.selectSupplier")}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="row row-between">
          <h3>{t("purchases.items")}</h3>
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => setLines([...lines, emptyLine(lines[lines.length - 1].key + 1)])}
            leftIcon={<Plus size={14} />}
          >
            {t("purchases.addItem")}
          </Button>
        </div>
        {lines.map((line) => (
          <OrderLineRow
            key={line.key}
            line={line}
            onChange={(changed) => setLines(lines.map((l) => (l.key === line.key ? changed : l)))}
            onRemove={lines.length > 1 ? () => setLines(lines.filter((l) => l.key !== line.key)) : undefined}
          />
        ))}
        <Field label={t("purchases.notes")}>
          <input value={notes} placeholder="PO-2026-08-14" onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
};
