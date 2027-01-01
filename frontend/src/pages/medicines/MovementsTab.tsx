import React, { useState } from "react";
import { ArrowDownRight, ArrowUpRight, History } from "lucide-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import { inventoryApi } from "../../services/api/inventory";
import { InventoryMovement } from "../../types";
import { ListState } from "./ListState";
import { textOr } from "./names";

type Movement = InventoryMovement & { notes?: string | null };

const STEP = 100;
/** The server sends the latest movements only, up to this many */
const MOST = 1000;

export const MovementsTab: React.FC = () => {
  const { t, language } = useI18n();
  const [limit, setLimit] = useState(STEP);
  const query = useQuery({
    queryKey: ["inventory", "movements", limit],
    queryFn: (): Promise<Movement[]> => inventoryApi.getMovements({ limit }),
    placeholderData: keepPreviousData,
  });
  const rows = query.data ?? [];

  return (
    <ListState query={query} isEmpty={rows.length === 0} emptyIcon={<History size={40} />} emptyText={t("medicines.emptyMovements")}>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>{t("medicines.movementDate")}</th>
              <th>{t("medicines.movementMedicine")}</th>
              <th>{t("medicines.movementReason")}</th>
              <th>{t("medicines.movementChange")}</th>
              <th>{t("medicines.movementRef")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const added = m.quantity_change > 0;
              return (
                <tr key={m.id}>
                  <td className="muted med-nowrap">{dateTime(m.created_at, language)}</td>
                  <td className="strong med-name-cell">{m.medicine_name || "—"}</td>
                  <td>
                    {textOr(t, `dashboard.recentActivity.types.${m.reason}`, m.reason)}
                    {m.notes && <div className="muted small med-note">{m.notes}</div>}
                  </td>
                  <td>
                    <span dir="ltr" className={`med-change num strong ${added ? "text-success" : "text-danger"}`}>
                      {added ? <ArrowUpRight size={15} aria-hidden /> : <ArrowDownRight size={15} aria-hidden />}
                      {added ? `+${m.quantity_change}` : m.quantity_change}
                    </span>
                  </td>
                  <td className="muted small">{m.reference_type || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="med-more muted small">
        {rows.length >= MOST ? (
          t("medicines.list.movementsLimit", { count: MOST })
        ) : rows.length >= limit || query.isPlaceholderData ? (
          <Button
            size="sm"
            variant="outline"
            isLoading={query.isFetching}
            onClick={() => setLimit((l) => Math.min(MOST, l + STEP))}
          >
            {t("medicines.list.loadMore")}
          </Button>
        ) : null}
      </div>
    </ListState>
  );
};
