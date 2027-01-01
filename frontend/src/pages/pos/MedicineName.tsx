import React from "react";
import { useI18n } from "../../i18n/i18nContext";
import type { Medicine } from "../../types";

/** The name in the user's language, with the other one beside it. */
export const MedicineName: React.FC<{ medicine: Medicine }> = ({ medicine }) => {
  const { language } = useI18n();
  const [main, other] = language === "ar" && medicine.name_ar ? [medicine.name_ar, medicine.name] : [medicine.name, medicine.name_ar];
  return (
    <>
      <span>{main}</span>
      {other && <span className="pos-other-name">({other})</span>}
    </>
  );
};
