import React, { useId } from "react";
import { useI18n } from "../../i18n/i18nContext";

interface ChoicesProps<K extends string> {
  label: string;
  /** Each value with the key of its text */
  options: Record<K, string>;
  value: K;
  onChange: (value: K) => void;
}

/** A few values to pick one from, all visible at once. */
export function Choices<K extends string>({ label, options, value, onChange }: ChoicesProps<K>): React.ReactElement {
  const { t } = useI18n();
  const labelId = useId();
  return (
    <div className="field" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="field-label">
        {label}
      </span>
      <div className="cust-choices">
        {(Object.keys(options) as K[]).map((key) => (
          <button
            key={key}
            type="button"
            className="cust-choice"
            aria-pressed={key === value}
            onClick={() => onChange(key)}
          >
            {t(options[key])}
          </button>
        ))}
      </div>
    </div>
  );
}
