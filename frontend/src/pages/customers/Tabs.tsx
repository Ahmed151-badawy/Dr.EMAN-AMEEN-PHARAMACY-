import React, { ReactNode } from "react";

interface TabsProps<K extends string> {
  tabs: Array<{ key: K; label: string; icon: ReactNode }>;
  selected: K;
  onSelect: (key: K) => void;
}

export function Tabs<K extends string>({ tabs, selected, onSelect }: TabsProps<K>): React.ReactElement {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={tab.key === selected}
          className="tab cust-tab"
          onClick={() => onSelect(tab.key)}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}
