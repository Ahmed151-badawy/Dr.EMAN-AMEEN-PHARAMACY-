import React, { ReactNode } from "react";

export const PageHeader: React.FC<{ icon?: ReactNode; title: ReactNode; subtitle?: ReactNode; children?: ReactNode }> = ({
  icon,
  title,
  subtitle,
  children,
}) => (
  <header className="page-head">
    <div>
      <h1 className="page-title">
        {icon}
        {title}
      </h1>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
    </div>
    {children && <div className="row row-wrap">{children}</div>}
  </header>
);
