import React, { useId } from "react";
import { Boxes, FileText, Layers } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useI18n } from "../../i18n/i18nContext";
import { Medicine } from "../../types";
import { BasicTab } from "./BasicTab";
import { ClassificationTab } from "./ClassificationTab";
import { PackagingTab } from "./PackagingTab";
import { EditorTab, useMedicineEditor } from "./useMedicineEditor";

const TABS: Array<{ key: EditorTab; label: string; icon: React.ReactNode }> = [
  { key: "basic", label: "medicines.tabBasic", icon: <FileText size={16} /> },
  { key: "classification", label: "medicines.tabClassification", icon: <Layers size={16} /> },
  { key: "packaging", label: "medicines.tabPackaging", icon: <Boxes size={16} /> },
];

export const MedicineForm: React.FC<{ medicine: Medicine | null; onClose: () => void }> = ({ medicine, onClose }) => {
  const { t } = useI18n();
  const formId = useId();
  const editor = useMedicineEditor(medicine, onClose);
  const { tab, setTab } = editor;
  const at = TABS.findIndex((x) => x.key === tab);

  const jump = (index: number) =>
    TABS[index] && (
      <Button variant="outline" size="sm" type="button" onClick={() => setTab(TABS[index].key)}>
        {t(TABS[index].label)}
      </Button>
    );

  return (
    <Modal
      wide
      title={t(medicine ? "medicines.editMedicine" : "medicines.addMedicine")}
      onClose={onClose}
      footer={
        <>
          <div className="row row-wrap med-foot-start">
            {jump(at - 1)}
            {jump(at + 1)}
          </div>
          <Button variant="outline" type="button" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" form={formId} isLoading={editor.isSaving}>{t("common.save")}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={editor.submit} className="stack">
        <div className="tabs" role="tablist">
          {TABS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={tab === x.key}
              className="tab med-tab"
              onClick={() => setTab(x.key)}
            >
              {x.icon}
              {t(x.label)}
            </button>
          ))}
        </div>
        {tab === "basic" && <BasicTab editor={editor} />}
        {tab === "classification" && <ClassificationTab editor={editor} />}
        {tab === "packaging" && <PackagingTab editor={editor} />}
      </form>
    </Modal>
  );
};
