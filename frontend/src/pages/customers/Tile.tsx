import React, { ReactNode } from "react";

export const Tile: React.FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
  <div className="cust-tile">
    <div className="stat-label">{label}</div>
    <div className="cust-tile-value">{children}</div>
  </div>
);
