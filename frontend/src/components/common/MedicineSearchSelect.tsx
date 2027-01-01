import React, { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "../../i18n/i18nContext";
import { medicinesApi } from "../../services/api/medicines";
import { Medicine } from "../../types";

interface MedicineSearchSelectProps {
  /** Currently selected medicine id ("" = nothing selected). */
  value: string;
  onSelect: (medicine: Medicine) => void;
  placeholder?: string;
  /** Filled in by Field */
  id?: string;
  "aria-describedby"?: string;
}

/**
 * Medicine picker that asks the server while the user types, so every product is reachable by
 * English or Arabic name, generic name, barcode or SKU.
 */
export const MedicineSearchSelect: React.FC<MedicineSearchSelectProps> = ({ value, onSelect, placeholder, id, ...aria }) => {
  const { t } = useI18n();
  const listId = useId();
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!value) setText("");
  }, [value]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(text.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [text]);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["medicines", "searchPicker", debounced],
    queryFn: () => medicinesApi.list({ q: debounced || undefined, active_only: true, limit: 30 }),
    enabled: open,
    staleTime: 30_000,
  });
  useEffect(() => setActive(0), [debounced]);

  // Until the answer to what is typed now has arrived, Enter must not pick from the older list
  const upToDate = !isFetching && text.trim() === debounced;

  const choose = (m: Medicine) => {
    onSelect(m);
    setText(m.name);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault(); // never submit the surrounding form from here
      if (open && upToDate && results[active]) choose(results[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.max(0, Math.min(results.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
    }
  };

  return (
    <div className="picker">
      <input
        {...aria}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
        aria-label={id ? undefined : placeholder}
        className="control"
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => {
          window.clearTimeout(closeTimer.current);
          setOpen(true);
        }}
        onBlur={() => {
          closeTimer.current = window.setTimeout(() => setOpen(false), 150);
        }}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul id={listId} role="listbox" className="picker-list">
          {results.length === 0 && <li className="picker-option muted">{isFetching ? t("common.loading") : t("common.noResults")}</li>}
          {results.map((m, i) => (
            <li
              key={m.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className="picker-option"
              // mousedown comes before the input loses focus, so the click is not lost
              onMouseDown={(e) => {
                e.preventDefault();
                choose(m);
              }}
            >
              <div className="strong">{m.name}</div>
              {(m.name_ar || m.strength) && <div className="small muted">{[m.name_ar, m.strength].filter(Boolean).join(" · ")}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
