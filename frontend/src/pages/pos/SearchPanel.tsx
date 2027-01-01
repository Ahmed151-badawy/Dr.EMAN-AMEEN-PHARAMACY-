import React from "react";
import { Scan, Search } from "lucide-react";
import { useI18n } from "../../i18n/i18nContext";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { SearchResults } from "./SearchResults";
import { Shelf } from "./Shelf";
import { AddMedicine, useMedicineSearch } from "./useMedicineSearch";

export const SearchPanel: React.FC<{ inputRef: React.RefObject<HTMLInputElement>; onAdd: AddMedicine }> = ({ inputRef, onAdd }) => {
  const { t } = useI18n();
  const search = useMedicineSearch(onAdd);
  return (
    <div className="pos-column">
      <Card>
        <form onSubmit={search.submit} className="pos-scanner">
          <Input
            ref={inputRef}
            value={search.text}
            onChange={(e) => search.setText(e.target.value)}
            onKeyDown={search.moveHighlight}
            placeholder={t("pos.scannerPlaceholder")}
            aria-label={t("pos.scannerTitle")}
            leftIcon={<Scan size={20} />}
            autoComplete="off"
          />
        </form>
        <div className="pos-hint">
          <Search size={13} />
          {t("pos.scanOrSearchHint")}
        </div>
      </Card>
      <Card>
        {search.term ? (
          <SearchResults
            term={search.term}
            results={search.results}
            isLoading={search.isLoading}
            highlighted={search.highlighted}
            onHighlight={search.setHighlighted}
            onPick={search.add}
          />
        ) : (
          <Shelf products={search.shelf} isLoading={search.isLoadingShelf} onPick={search.add} />
        )}
      </Card>
    </div>
  );
};
