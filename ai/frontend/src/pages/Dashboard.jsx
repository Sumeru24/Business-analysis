import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, BarChart, Bar, PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  DollarSign, ShoppingBag, Users, TrendingUp, Package, Lightbulb,
  AlertTriangle, Sparkles, TrendingDown, ArrowRight, Rocket, Filter,
} from "lucide-react";
import { api } from "../api.js";
import KpiCard from "../components/KpiCard.jsx";
import Section from "../components/Section.jsx";
import { DashboardSkeleton } from "../components/Skeleton.jsx";
import { useDateRange } from "../context/DateRangeContext.jsx";

const COLORS = ["#4f6bff", "#a855f7", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899"];

const SEV_STYLES = {
  high:   { badge: "badge-down",                         icon: AlertTriangle, color: "text-red-300" },
  medium: { badge: "border-amber-400/40 text-amber-200", icon: AlertTriangle, color: "text-amber-300" },
  low:    { badge: "badge-up",                           icon: Sparkles,      color: "text-emerald-300" },
};

const PRESETS = [
  { value: "all", label: "All Time" },
  { value: "7d", label: "7 Days" },
  { value: "30d", label: "30 Days" },
  { value: "90d", label: "90 Days" },
  { value: "6m", label: "6 Months" },
  { value: "1y", label: "1 Year" },
];

function filterByDateRange(data, start, end) {
  if (!start || !end) return data;
  const filterFn = (item) => {
    if (!item.period) return true;
    const d = item.period.slice(0, 10);
    return d >= start && d <= end;
  };
  return {
    ...data,
    revenue_trend: (data.revenue_trend || []).filter(filterFn),
    revenue_daily: (data.revenue_daily || []).filter(filterFn),
  };
}

export default function Dashboard() {
  const [data, setData]         = useState(null);
  const [rawData, setRawData]   = useState(null);
  const [insights, setInsights] = useState(null);
  const [err, setErr]           = useState(null);
  const [drillProduct, setDrillProduct] = useState(null);
  const navigate = useNavigate();
  const { start, end, setPreset, label } = useDateRange();

  const loadData = useCallback(() => {
    Promise.all([api.dashboard(), api.insights()])
      .then(([d, i]) => { setRawData(d); setInsights(i); })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Apply date filter
  useEffect(() => {
    if (rawData) {
      setData(filterByDateRange(rawData, start, end));
    }
  }, [rawData, start, end]);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!data) return <DashboardSkeleton />;

  const k = data.kpis;
  const top = insights?.available ? insights.top_insight : null;
  const trendUp = top?.type === "growth" || top?.type === "regional_growth" || top?.type === "category_growth";
  const topIcon = trendUp ? TrendingUp : (top?.type === "decline" ? TrendingDown : Sparkles);
  const topColor = trendUp ? "text-emerald-300" : (top?.type === "decline" ? "text-red-300" : "text-[var(--text-primary)]");

  const tooltipStyle = {
    background: "var(--tooltip-bg)",
    border: "1px solid var(--tooltip-border)",
    borderRadius: 10,
    color: "var(--text-primary)",
  };

  // Drill-down: filter top products by clicked product
  const displayProducts = drillProduct
    ? (data.top_products || []).filter((p) => p.product === drillProduct)
    : data.top_products;

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Business Dashboard</h1>
          <p className="text-[var(--text-muted)] text-xs sm:text-sm">Dataset: {data.dataset}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[var(--input-bg)] rounded-lg border border-[var(--input-border)] p-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPreset(p.value)}
                className={`px-2.5 py-1 text-xs rounded-md transition-all ${
                  (label === p.value || (p.value === "all" && label === "All Time"))
                    ? "bg-brand-500 text-white font-medium shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="badge">Live AI analysis</span>
        </div>
      </header>

      {top && (
        <div
          className="card relative overflow-hidden border-brand-500/30 cursor-pointer hover:border-brand-500/50 transition-colors"
          onClick={() => navigate("/insights")}
        >
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-purple-500/15 blur-3xl" />
          <div className="relative flex items-start gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-400/30 to-pink-500/20 border border-amber-300/30">
              <Lightbulb className="text-amber-200" size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] uppercase tracking-widest text-amber-200/80 font-semibold">Top Insight</div>
              <h2 className={`mt-1 text-lg sm:text-xl font-bold ${topColor} flex items-center gap-2 flex-wrap`}>
                <topIcon size={18} /> {top.headline}
              </h2>
              <p className="text-[var(--text-secondary)] mt-1 text-xs sm:text-sm leading-relaxed">{top.detail}</p>
            </div>
            <ArrowRight size={16} className="text-[var(--text-muted)] shrink-0 mt-2" />
          </div>

          {insights?.available && (insights.warnings.length > 0 || insights.opportunities.length > 0) && (
            <div className="relative mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.warnings.slice(0, 1).map((w, i) => {
                const sev = SEV_STYLES[w.severity] || SEV_STYLES.medium;
                const Icon = sev.icon;
                return (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)]">
                    <Icon className={`shrink-0 mt-0.5 ${sev.color}`} size={16} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">Warning:</span>
                        <span className="text-sm text-[var(--text-secondary)]">{w.title}</span>
                      </div>
                      <p className="text-[var(--text-muted)] text-xs mt-0.5">{w.detail}</p>
                    </div>
                  </div>
                );
              })}
              {insights.opportunities.slice(0, 1).map((o, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04]">
                  <Rocket className="text-emerald-300 shrink-0 mt-0.5" size={16} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">Opportunity:</span>
                      <span className="text-sm text-[var(--text-secondary)]">{o.title}</span>
                    </div>
                    <p className="text-[var(--text-muted)] text-xs mt-0.5">{o.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div onClick={() => navigate("/analyze")} className="cursor-pointer hover:scale-[1.02] transition-transform">
          <KpiCard label="Total Revenue"   value={k.total_revenue} icon={DollarSign} format="money" delta={k.month_over_month_growth} />
        </div>
        <div onClick={() => navigate("/analyze")} className="cursor-pointer hover:scale-[1.02] transition-transform">
          <KpiCard label="Orders"          value={k.total_orders}  icon={ShoppingBag} />
        </div>
        <div onClick={() => navigate("/analyze")} className="cursor-pointer hover:scale-[1.02] transition-transform">
          <KpiCard label="Avg Order Value" value={k.avg_order_value} icon={TrendingUp} format="money" />
        </div>
        <div onClick={() => navigate("/segments")} className="cursor-pointer hover:scale-[1.02] transition-transform">
          <KpiCard label="Customers"       value={k.unique_customers} icon={Users} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <Section title="Revenue Trend" subtitle="Monthly aggregate" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data.revenue_trend}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#4f6bff" stopOpacity={0.6}/>
                  <stop offset="100%" stopColor="#4f6bff" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--chart-grid)" />
              <XAxis dataKey="period" stroke="var(--text-muted)" fontSize={11} />
              <YAxis stroke="var(--text-muted)" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="revenue" stroke="#6b8aff" fill="url(#rev)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Section>

        <Section title="Customer Segments" subtitle="Spend tiers">
          {data.segments?.segments?.length ? (
            <div
              className="cursor-pointer"
              onClick={() => navigate("/segments")}
            >
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={data.segments.segments} dataKey="value" nameKey="name" outerRadius={80} innerRadius={45}>
                    {data.segments.segments.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-[var(--text-muted)] text-sm">Need customer + revenue columns.</p>
          )}
        </Section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Section
          title="Top Products"
          subtitle={drillProduct ? `Filtered: ${drillProduct}` : "Click a bar to drill down"}
          action={drillProduct ? (
            <button onClick={() => setDrillProduct(null)} className="text-xs text-brand-500 hover:underline">
              Clear filter
            </button>
          ) : null}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={displayProducts} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid stroke="var(--chart-grid)" />
              <XAxis type="number" stroke="var(--text-muted)" fontSize={11} />
              <YAxis type="category" dataKey="product" stroke="var(--text-muted)" fontSize={11} width={100} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar
                dataKey="value"
                fill="#a855f7"
                radius={[0, 6, 6, 0]}
                onClick={(entry) => {
                  if (drillProduct === entry.product) {
                    setDrillProduct(null);
                  } else {
                    setDrillProduct(entry.product);
                  }
                }}
                style={{ cursor: "pointer" }}
              />
            </BarChart>
          </ResponsiveContainer>
        </Section>

        <Section title="Category Mix" subtitle="Revenue share by category">
          <div
            className="cursor-pointer"
            onClick={() => navigate("/analyze")}
          >
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={data.category} dataKey="value" nameKey="name" outerRadius={90}>
                  {data.category.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
    </div>
  );
}
