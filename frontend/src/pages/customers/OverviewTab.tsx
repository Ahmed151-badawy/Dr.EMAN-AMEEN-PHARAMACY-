import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../i18n/i18nContext";
import { dateTime } from "../../lib/format";
import { customersApi } from "../../services/api/customers";
import { ListState } from "../sales/ListState";
import { Money } from "../sales/Money";
import { SaleStatusBadge } from "../sales/SaleStatusBadge";
import { Tile } from "./Tile";

interface OverviewTabProps {
  customerId: string;
  onViewSale?: (saleId: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ customerId, onViewSale }) => {
  const { t, language } = useI18n();
  const stats = useQuery({
    queryKey: ["customers", "stats", customerId],
    queryFn: () => customersApi.getStats(customerId),
  });
  const sales = useQuery({
    queryKey: ["customers", "sales", customerId],
    queryFn: () => customersApi.getSales(customerId),
  });

  return (
    <div className="stack">
      <ListState query={stats}>
        {stats.data && (
          <div className="stack-sm">
            <div className="cust-tiles">
              <Tile label={t("customers.totalVisits")}>{stats.data.total_visits}</Tile>
              <Tile label={t("customers.totalSpent")}>
                <Money value={stats.data.total_spent} />
              </Tile>
              <Tile label={t("customers.averageBasket")}>
                <Money value={stats.data.average_basket_value} />
              </Tile>
              <Tile label={t("customers.lastPurchase")}>
                <span className="cust-tile-date">
                  {stats.data.last_purchase_date
                    ? dateTime(stats.data.last_purchase_date, language)
                    : t("customers.never")}
                </span>
              </Tile>
            </div>
            <p className="small muted">{t("customers.statsLimitationNote")}</p>
          </div>
        )}
      </ListState>

      <h3 className="cust-heading">
        <Receipt size={16} />
        {t("customers.salesHistory")}
      </h3>
      <ListState query={sales} isEmpty={!sales.data?.length} emptyText={t("customers.noSalesHistory")}>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{t("sales.date")}</th>
                <th>{t("sales.payment")}</th>
                <th className="num">{t("sales.total")}</th>
                <th>{t("sales.status")}</th>
                {onViewSale && <th className="num">{t("common.actions")}</th>}
              </tr>
            </thead>
            <tbody>
              {sales.data?.map((sale) => (
                <tr key={sale.id}>
                  <td>{dateTime(sale.created_at, language)}</td>
                  <td>{t(`sales.paymentMethods.${sale.payment_method}`)}</td>
                  <td className="num strong">
                    <Money value={sale.total_amount} />
                  </td>
                  <td>
                    <SaleStatusBadge status={sale.status} />
                  </td>
                  {onViewSale && (
                    <td className="num">
                      <Button size="sm" variant="outline" onClick={() => onViewSale(sale.id)}>
                        {t("sales.viewReceipt")}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ListState>
    </div>
  );
};
