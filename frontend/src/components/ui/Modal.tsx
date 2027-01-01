import React, { ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";

interface ModalProps {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/** Escape closes it, Tab stays inside it, and the focus goes back where it was. */
export const Modal: React.FC<ModalProps> = ({ title, onClose, children, footer, wide }) => {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const titleId = useId();

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const inside = () =>
      Array.from(
        box.current?.querySelectorAll<HTMLElement>("input, select, textarea, button, a[href], [tabindex='0']") ?? []
      ).filter((e) => !e.hasAttribute("disabled"));
    if (!box.current?.contains(document.activeElement)) {
      (inside().find((e) => !e.classList.contains("modal-close")) ?? box.current)?.focus();
    }
    const onKey = (e: KeyboardEvent) => {
      // With two dialogs open only the upper one reacts
      const open = document.querySelectorAll(".modal");
      if (open[open.length - 1] !== box.current) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
      } else if (e.key === "Tab") {
        const items = inside();
        const edge = e.shiftKey ? items[0] : items[items.length - 1];
        if (document.activeElement === edge || !box.current?.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`modal animate-fade-in${wide ? " modal-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button modal-close" onClick={onClose} aria-label={t("common.close")}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
};
