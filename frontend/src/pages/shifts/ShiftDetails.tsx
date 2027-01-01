import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import { Shift } from "../../services/api/shifts";
import { dateTime, money, num } from "../../lib/format";

export const ShiftDetails: React.FC<{ shift: Shift }> = ({ shift }) => {
  const { t, language } = useI18n();
  const x = shift.totals;
  const drawer: Array<[string, string, string]> = x
    ? [
        ["", "openingCash", shift.opening_cash],
        ["+", "cashSales", x.cash_sales],
        ["+", "customerPayments", x.customer_payments],
        ["+", "cashIn", x.cash_in],
        ["-", "cashRefunds", x.cash_refunds],
        ["-", "cashOut", x.cash_out],
      ]
    : [["", "openingCash", shift.opening_cash]];
  const difference = num(shift.difference);

  return (
    <div className="stack">
      <div className="grid">
        <table className="table">
          <tbody>
            {drawer.map(([sign, key, value]) => (
              <tr key={key}>
                <td>{t(`shifts.${key}`)}</td>
                <td className="num">{sign} {money(value)}</td>
              </tr>
            ))}
            {shift.expected_cash !== null && (
              <tr className="strong">
                <td>{t("shifts.expected")}</td>
                <td className="num">{money(shift.expected_cash)}</td>
              </tr>
            )}
            {shift.counted_cash !== null && (
              <tr className="strong">
                <td>{t("shifts.counted")}</td>
                <td className="num">{money(shift.counted_cash)}</td>
              </tr>
            )}
          </tbody>
        </table>
        {x && (
          <table className="table">
            <tbody>
              {(["card_sales", "wallet_sales", "credit_sales"] as const).map((key) => (
                <tr key={key}>
                  <td>{t(`shifts.${key}`)}</td>
                  <td className="num">{money(x[key])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {!x && <p className="notice">{t("shifts.hidden")}</p>}
      {shift.difference !== null && (
        <p className={`notice ${difference === 0 ? "notice-success" : "notice-warning"}`}>
          {difference === 0
            ? t("shifts.matches")
            : t(difference < 0 ? "shifts.short" : "shifts.over", { amount: money(Math.abs(difference)) })}
        </p>
      )}
      {shift.notes && <p>{shift.notes}</p>}
      {shift.movements.length > 0 && (
        <table className="table">
          <tbody>
            {shift.movements.map((m, i) => (
              <tr key={i}>
                <td>{dateTime(m.created_at, language)}</td>
                <td>{m.reason}</td>
                <td className="num">{money(m.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
