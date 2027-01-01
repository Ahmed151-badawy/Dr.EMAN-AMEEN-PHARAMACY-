import React, { ReactNode } from "react";

export const TabHead: React.FC<{ title: string; subtitle: string; children?: ReactNode }> = ({ title, subtitle, children }) => (
  <div className="row row-wrap row-between">
    <div>
      <h2 className="fin-section">{title}</h2>
      <p className="small muted">{subtitle}</p>
    </div>
    {children}
  </div>
);
