import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function KpiCard({ label, value, delta, icon: Icon, format = "number" }) {
  const fmt = (v) => {
    if (v === undefined || v === null) return "—";
    if (format === "money") {
      const n = Number(v);
      if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
      if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
      return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
    }
    if (format === "pct") return `${Number(v).toFixed(2)}%`;
    return Number(v).toLocaleString();
  };

  const Trend = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const trendClass = delta > 0 ? "badge-up" : delta < 0 ? "badge-down" : "";
  const trendColor = delta > 0 ? "text-emerald-500" : delta < 0 ? "text-red-500" : "text-[var(--text-muted)]";

  return (
    <div className="kpi-card group">
      <div className="flex items-center justify-between text-[var(--text-muted)] text-xs uppercase tracking-wide">
        <span className="font-medium">{label}</span>
        {Icon && (
          <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--kpi-gradient-from)] group-hover:scale-110 transition-transform">
            <Icon size={14} className="text-brand-500" />
          </div>
        )}
      </div>
      <div className="mt-2.5 text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
        {fmt(value)}
      </div>
      {delta !== undefined && delta !== null && (
        <div className={`mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold ${trendColor}`}>
          <Trend size={13} />
          <span>{Number(delta).toFixed(1)}%</span>
          <span className="text-[var(--text-muted)] font-normal">vs last period</span>
        </div>
      )}
    </div>
  );
}
