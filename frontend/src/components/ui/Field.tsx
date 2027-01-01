import React, { ReactElement, ReactNode, cloneElement, useId } from "react";

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** One input, select or textarea */
  children: ReactElement;
}

/** A labelled control: clicking the label focuses it and screen readers hear the hint and error. */
export const Field: React.FC<FieldProps> = ({ label, hint, error, required, children }) => {
  const id = useId();
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {cloneElement(children, {
        id,
        className: `control ${children.props.className ?? ""}`.trim(),
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <span id={`${id}-note`} className={error ? "field-error" : "field-hint"}>
          {note}
        </span>
      )}
    </div>
  );
};
