import React, { Fragment } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { money } from "../../lib/format";
import { PackagingForm, getContextualUnitDisplay } from "../../utils/packaging";
import { PricedForm, previewPrices } from "./packagingPricing";

interface Step {
  name: string;
  price: string;
  main?: boolean;
}

export const HierarchyPreview: React.FC<{ pkg: PackagingForm; form: PricedForm }> = ({ pkg, form }) => {
  const { t, direction } = useI18n();
  const isArabic = direction === "rtl";
  const p = previewPrices(pkg, form);
  const baseUnit = getContextualUnitDisplay("unit", form.form, isArabic);
  const Arrow = isArabic ? ArrowLeft : ArrowRight;

  const steps: Record<PackagingForm["template"], Step[]> = {
    box_strip_unit: [
      { name: t("medicines.pack.oneStrip"), price: t("medicines.pack.perStrip", { price: money(p.strip) }), main: true },
      { name: t("medicines.pack.oneBox"), price: t("medicines.pack.perBoxOfStrips", { price: money(p.box), count: p.strips }) },
      { name: t("medicines.pack.oneBaseUnit", { unit: baseUnit }), price: t("medicines.pack.perUnit", { price: money(p.unit) }) },
    ],
    box_unit: [
      { name: t("medicines.pack.oneBox"), price: t("medicines.pack.perBox", { price: money(p.box) }) },
      { name: `${p.unitsPerBox} ${baseUnit}`, price: t("medicines.pack.perUnit", { price: money(p.unit) }) },
    ],
    single_unit: [{ name: `1 ${baseUnit}`, price: t("medicines.pack.singlePrice", { price: money(p.unit) }) }],
  };

  return (
    <section className="med-preview stack-sm">
      <h3 className="med-section-title">{t("medicines.pack.preview")}</h3>
      <div className="row row-wrap">
        {steps[pkg.template].map((step, i) => (
          <Fragment key={step.name}>
            {i > 0 && <Arrow size={18} className="muted med-no-shrink" aria-hidden />}
            <div className={`med-step${step.main ? " med-step-main" : ""}`}>
              <span className="strong">{step.name}</span>
              <span className="muted small">{step.price}</span>
            </div>
          </Fragment>
        ))}
      </div>
    </section>
  );
};
