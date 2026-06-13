import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function KpiCard({ label, value, delta, icon: Icon, format = "number" }) {
  const fmt = (v) => {
    if (v === undefined || v === null) return "—";
    if (format === "money") {
      const n = Number(v);
      if (Math.abs(n) >= 1_000_000) return `₹${(n / 1_000_000).toFixed(2)}M`;
      if (Math.abs(n) >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
      return `₹${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    }
    if (format === "pct") return `${Number(v).toFixed(2)}%`;
    return Number(v).toLocaleString();
  };

  const Trend = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const trendClass = delta > 0 ? "badge-up" : delta < 0 ? "badge-down" : "";

  return (
    <div className="kpi-card">
      <div className="flex items-center justify-between text-[var(--text-muted)] text-xs uppercase tracking-wide">
        <span>{label}</span>
        {Icon && <Icon size={16} />}
      </div>
      <div className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">{fmt(value)}</div>
      {delta !== undefined && delta !== null && (
        <div className={`badge mt-3 inline-flex items-center gap-1 ${trendClass}`}>
          <Trend size={12} />
          {Number(delta).toFixed(2)}% MoM
        </div>
      )}
    </div>
  );
}
