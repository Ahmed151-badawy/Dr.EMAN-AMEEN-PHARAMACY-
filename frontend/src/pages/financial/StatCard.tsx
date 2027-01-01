import React, { ReactNode } from "react";
import { num } from "../../lib/format";
import { Card } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { Amount } from "./shared/Amount";

interface StatCardProps {
  label: string;
  hint: string;
  /** undefined while it loads */
  value: number | undefined;
  corner: ReactNode;
  accent?: "primary" | "secondary" | "success";
}

export const StatCard: React.FC<StatCardProps> = ({ label, hint, value, corner, accent }) => {
  const tone = accent && (num(value) < 0 ? "danger" : accent);
  return (
    <Card className={tone ? `fin-accent fin-accent-${tone}` : ""}>
      <div className="row row-between">
        <span className="stat-label">{label}</span>
        {corner}
      </div>
      <div className="stat-value">{value === undefined ? <Skeleton width="100px" height="28px" /> : <Amount value={value} />}</div>
      <div className="small muted">{hint}</div>
    </Card>
  );
};
