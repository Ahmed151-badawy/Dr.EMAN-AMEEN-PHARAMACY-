import React, { useEffect, useRef } from "react";
import { ArrowUpDown, CornerDownLeft, Search, X } from "lucide-react";
import { useI18n } from "../../../i18n/i18nContext";
import type { NavItemKey } from "../../layout/navigation";
import { SearchOption } from "./SearchOption";
import { SearchResult, useGlobalSearch } from "./useGlobalSearch";
import "./global-search.css";

interface SearchDialogProps {
  onClose: () => void;
  onNavigateTab: (tab: NavItemKey, searchParam?: string) => void;
}

const GROUPS = [
  { type: "page", icon: "🧭", label: "search.pagesGroup" },
  { type: "medicine", icon: "💊", label: "search.medicinesGroup" },
  { type: "customer", icon: "👥", label: "search.customersGroup" },
] as const;

const keyOf = (r: SearchResult) =>
  r.type === "page" ? r.page : r.type === "medicine" ? `m-${r.medicine.id}` : `c-${r.customer.id}`;
const optionId = (index: number) => `global-search-${index}`;

/** Not built on Modal, which ignores Escape once something is typed; here Escape always closes. */
export const SearchDialog: React.FC<SearchDialogProps> = ({ onClose, onNavigateTab }) => {
  const { t } = useI18n();
  const { input, query, results, isSearching, selected, setInput, move } = useGlobalSearch();
  const inputRef = useRef<HTMLInputElement>(null);
  const clearRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => before?.focus?.();
  }, []);

  useEffect(() => {
    document.getElementById(optionId(selected))?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const select = (result: SearchResult) => {
    if (result.type === "page") onNavigateTab(result.page);
    else if (result.type === "medicine") onNavigateTab("medicines", result.medicine.name);
    else onNavigateTab("customers", result.customer.name);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const onClearButton = e.target === clearRef.current;
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Escape") onClose();
    else if (e.key === "Tab") (onClearButton ? inputRef : clearRef).current?.focus();
    else if (e.key === "Enter" && !onClearButton) {
      if (results[selected]) select(results[selected]);
    } else return;
    e.preventDefault();
  };

  return (
    <div className="search-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      {/* The "modal" class tells a Modal underneath that it is not the upper dialog */}
      <div className="modal search-dialog" role="dialog" aria-modal="true" aria-label={t("search.title")} tabIndex={-1} onKeyDown={onKeyDown}>
        <div className="search-bar">
          <Search size={22} color="var(--color-primary)" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={t("search.title")}
            aria-expanded={results.length > 0}
            aria-controls="global-search-results"
            aria-activedescendant={results[selected] ? optionId(selected) : undefined}
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("search.placeholder")}
          />
          {input && (
            <button
              ref={clearRef}
              type="button"
              className="icon-button"
              aria-label={t("search.clear")}
              onClick={() => {
                setInput("");
                inputRef.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          )}
          <span className="search-key">ESC</span>
        </div>

        <div id="global-search-results" className="search-results" role="listbox" aria-label={t("search.title")}>
          {GROUPS.map(({ type, icon, label }) => {
            const group = results.map((result, index) => ({ result, index })).filter(({ result }) => result.type === type);
            return (
              group.length > 0 && (
                <div key={type} role="group" aria-label={t(label)}>
                  <div className="search-group">
                    {icon} {t(label)}
                    {type !== "page" && ` (${group.length})`}
                  </div>
                  {group.map(({ result, index }) => (
                    <SearchOption
                      key={keyOf(result)}
                      id={optionId(index)}
                      result={result}
                      selected={index === selected}
                      onSelect={() => select(result)}
                    />
                  ))}
                </div>
              )
            );
          })}
          {isSearching && <div className="search-wait" role="status">{t("search.searching")}</div>}
          {!isSearching && results.length === 0 && (
            <div className="search-none" role="status">
              <Search size={36} color="var(--color-border)" />
              <strong>{t("search.none", { query })}</strong>
              <span>{t("search.noneHint")}</span>
            </div>
          )}
        </div>

        <div className="search-foot">
          <span><ArrowUpDown size={14} /> {t("search.navigate")}</span>
          <span><CornerDownLeft size={14} /> {t("search.select")}</span>
          <span className="search-foot-end">{t("search.escape")}</span>
        </div>
      </div>
    </div>
  );
};
