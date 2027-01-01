import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { useToast } from "../../context/ToastContext";
import { Button } from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { medicinesApi } from "../../services/api/medicines";
import { StockCountLineInput, stockCountsApi } from "../../services/api/stockCounts";
import type { Medicine } from "../../types";
import { toBaseUnits } from "./quantity";
import type { PackageUnit } from "./types";

interface Props {
  countId: string;
  medicine: Medicine;
  onSaved: () => void;
}

/** Every known batch of one product, and room for a batch the system does not know. */
export const CountMedicine: React.FC<Props> = ({ countId, medicine, onSaved }) => {
  const { t, language } = useI18n();
  const batches = useQuery({ queryKey: ["stock-counts", "batches", medicine.id], queryFn: () => medicinesApi.listBatches(medicine.id) });
  const units = [...(medicine.package_units ?? [])]
    .filter((u): u is PackageUnit => Boolean(u.id) && u.is_active !== false)
    .sort((a, b) => Number(b.conversion_factor) - Number(a.conversion_factor));

  return (
    <div className="stack">
      <h2>{(language === "ar" && medicine.name_ar) || medicine.name}</h2>
      {batches.data?.map((b) => (
        <Row
          key={b.id}
          countId={countId}
          units={units}
          onSaved={onSaved}
          title={`${t("stock_counts.batch")} ${b.batch_number ?? "-"} · ${t("stock_counts.expiry")} ${b.expiry_date} · ${t("stock_counts.inSystem")} ${b.quantity}`}
          line={(counted_quantity) => ({ batch_id: b.id, counted_quantity })}
        />
      ))}
      <NewBatch countId={countId} medicine={medicine} units={units} onSaved={onSaved} />
    </div>
  );
};

interface RowProps {
  countId: string;
  units: PackageUnit[];
  title: string;
  line: (quantity: number) => StockCountLineInput | null;
  onSaved: () => void;
  children?: React.ReactNode;
}

const Row: React.FC<RowProps> = ({ countId, units, title, line, onSaved, children }) => {
  const { t, language } = useI18n();
  const toast = useToast();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const quantity = toBaseUnits(typed, units);
  const input = quantity === null ? null : line(quantity);
  const save = useMutation({
    mutationFn: (value: StockCountLineInput) => stockCountsApi.saveLine(countId, value),
    onSuccess: (saved) => {
      toast.success(t("stock_counts.saved", { found: saved.counted_quantity, unit: saved.base_unit_name }));
      setTyped({});
      onSaved();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form
      className="card-flat stack-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (input) save.mutate(input);
      }}
    >
      <span className="strong">{title}</span>
      {children}
      <div className="row row-wrap">
        {units.map((u) => (
          <Field key={u.id} label={language === "ar" ? u.unit_name_ar : u.unit_name_en}>
            <input
              type="number" min="0" step="1" inputMode="numeric" value={typed[u.id] ?? ""}
              onChange={(e) => setTyped({ ...typed, [u.id]: e.target.value })}
            />
          </Field>
        ))}
        <Button type="submit" disabled={!input} isLoading={save.isPending}>
          {quantity === null ? t("common.save") : t("stock_counts.saveTotal", { total: quantity })}
        </Button>
      </div>
    </form>
  );
};

const NewBatch: React.FC<Omit<Props, "onSaved"> & { units: PackageUnit[]; onSaved: () => void }> = ({ countId, medicine, units, onSaved }) => {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const [batchNumber, setBatchNumber] = useState("");
  const [expiry, setExpiry] = useState("");

  if (!shown) return <Button variant="ghost" onClick={() => setShown(true)}>{t("stock_counts.unknownBatch")}</Button>;
  return (
    <Row
      countId={countId}
      units={units}
      title={t("stock_counts.unknownBatch")}
      onSaved={() => {
        setShown(false);
        setBatchNumber("");
        setExpiry("");
        onSaved();
      }}
      line={(counted_quantity) =>
        expiry ? { medicine_id: medicine.id, batch_number: batchNumber.trim() || null, expiry_date: expiry, counted_quantity } : null
      }
    >
      <div className="grid-2">
        <Field label={t("stock_counts.batch")}>
          <input maxLength={100} value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} />
        </Field>
        <Field label={t("stock_counts.expiry")} required>
          <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </Field>
      </div>
    </Row>
  );
};
