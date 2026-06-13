import React, { useEffect, useState } from "react";
import { Download, FileBarChart, Sparkles, ArrowRight, Calendar, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const PERIODS = [
  { id: "executive", label: "Executive", icon: FileBarChart },
  { id: "weekly",    label: "Weekly",    icon: Calendar },
  { id: "monthly",   label: "Monthly",   icon: Calendar },
  { id: "yearly",    label: "Yearly",    icon: Calendar },
];

function GrowthPill({ value, suffix = "%" }) {
  if (value === null || value === undefined || isNaN(value)) {
    return <span className="text-[var(--text-muted)] text-xs">—</span>;
  }
  const v = Number(value);
  const Icon = v > 0.5 ? TrendingUp : v < -0.5 ? TrendingDown : Minus;
  const cls = v > 0.5 ? "text-green-300" : v < -0.5 ? "text-red-300" : "text-[var(--text-muted)]";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-mono ${cls}`}>
      <Icon size={12} />
      {v > 0 ? "+" : ""}{v}{suffix}
    </span>
  );
}

function PeriodReport({ data, period }) {
  if (data?.available === false) {
    return (
      <div className="card text-amber-300 text-sm">
        {data.note || "This period is unavailable for the current dataset."}
      </div>
    );
  }

  const k = data.kpis || {};
  const pk = data.previous_kpis || {};
  const g = data.growth || {};
  const w = data.window || {};

  const kpiCards = [
    { label: "Revenue",     curr: k.total_revenue,     prev: pk.total_revenue,     money: true,  growth: g.revenue_pct },
    { label: "Orders",      curr: k.total_orders,      prev: pk.total_orders,      money: false, growth: g.orders_pct },
    { label: "AOV",         curr: k.avg_order_value,   prev: pk.avg_order_value,   money: true,  growth: null },
    { label: "Customers",   curr: k.unique_customers,  prev: pk.unique_customers,  money: false, growth: g.customers_pct },
    { label: "Units",       curr: k.total_units,       prev: pk.total_units,       money: false, growth: null },
  ];

  return (
    <>
      {w.current && (
        <Section
          title={`${data.period_label || "Period"} Window`}
          subtitle={`${w.current.start} → ${w.current.end} · Previous: ${w.previous?.start} → ${w.previous?.end}`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {kpiCards.map((c) => (
              <div key={c.label} className="bg-[var(--input-bg)] rounded-xl p-3 border border-[var(--border-color)]">
                <div className="text-[11px] uppercase text-[var(--text-muted)] flex items-center justify-between">
                  <span>{c.label}</span>
                  {c.growth !== null && c.growth !== undefined && <GrowthPill value={c.growth} />}
                </div>
                <div className="font-bold text-[var(--text-primary)] mt-1 text-lg">
                  {c.curr === null || c.curr === undefined
                    ? "—"
                    : c.money
                      ? `₹${Number(c.curr).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                      : Number(c.curr).toLocaleString()}
                </div>
                {c.prev !== null && c.prev !== undefined && (
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    prev: {c.money ? "₹" : ""}{Number(c.prev).toLocaleString(undefined, { maximumFractionDigits: c.money ? 2 : 0 })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Key Insights" subtitle={`${data.period_label || "Period"} highlights`}>
          <ul className="space-y-3 text-sm">
            {(data.insights || []).map((i, idx) => (
              <li key={idx} className="flex gap-2">
                <Sparkles size={14} className="dark:text-brand-100 text-brand-600 mt-1 shrink-0" />
                <span className="text-[var(--text-secondary)]">{i}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Recommendations" subtitle={`Next-best actions for this ${(data.period_label || "period").toLowerCase()} period`}>
          <ul className="space-y-3 text-sm">
            {(data.recommendations || []).map((r, idx) => (
              <li key={idx} className="flex gap-2">
                <ArrowRight size={14} className="text-green-300 mt-1 shrink-0" />
                <span className="text-[var(--text-secondary)]">{r}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title={`Top Categories (${data.period_label || "Period"})`}>
          <table className="data">
            <thead><tr><th>Category</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>
              {(data.top_categories || []).map((c) => (
                <tr key={c.name}>
                  <td>{c.name}</td>
                  <td className="font-semibold text-right">₹{Number(c.value).toLocaleString()}</td>
                </tr>
              ))}
              {(!data.top_categories || data.top_categories.length === 0) && (
                <tr><td colSpan={2} className="text-[var(--text-muted)] text-center py-4">No data in this period</td></tr>
              )}
            </tbody>
          </table>
        </Section>

        <Section title={`Top Products (${data.period_label || "Period"})`}>
          <table className="data">
            <thead><tr><th>Product</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>
              {(data.top_products || []).map((p) => (
                <tr key={p.product}>
                  <td>{p.product}</td>
                  <td className="font-semibold text-right">₹{Number(p.value).toLocaleString()}</td>
                </tr>
              ))}
              {(!data.top_products || data.top_products.length === 0) && (
                <tr><td colSpan={2} className="text-[var(--text-muted)] text-center py-4">No data in this period</td></tr>
              )}
            </tbody>
          </table>
        </Section>
      </div>

      {data.revenue_trend && data.revenue_trend.length > 0 && (
        <Section
          title={`${data.period_label || "Period"} Revenue Trend`}
          subtitle={`${data.revenue_trend.length} ${data.frequency === "D" ? "days" : data.frequency === "W" ? "weeks" : data.frequency === "M" ? "months" : "years"}`}
        >
          <table className="data">
            <thead><tr><th>Period</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>
              {data.revenue_trend.map((p) => (
                <tr key={p.period}>
                  <td>{p.period}</td>
                  <td className="font-semibold text-right">₹{Number(p.revenue).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <FileBarChart size={14} />
        {data.anomalies_detected || 0} anomalies detected in this {(data.period_label || "period").toLowerCase()} window.
        Review them on the Analyze page.
      </div>
    </>
  );
}

function ExecutiveReport({ data }) {
  const k = data.kpis || {};
  return (
    <>
      <Section title="Executive Summary" subtitle="Automatically generated">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            ["Revenue",   `₹${Number(k.total_revenue).toLocaleString()}`],
            ["Orders",    Number(k.total_orders).toLocaleString()],
            ["AOV",       `₹${Number(k.avg_order_value).toLocaleString()}`],
            ["Customers", Number(k.unique_customers).toLocaleString()],
            ["Units",     Number(k.total_units).toLocaleString()],
            ["Growth",    `${k.month_over_month_growth}%`],
          ].map(([label, v]) => (
            <div key={label} className="bg-[var(--input-bg)] rounded-xl p-3 border border-[var(--border-color)]">
              <div className="text-[11px] uppercase text-[var(--text-muted)]">{label}</div>
              <div className="font-bold text-[var(--text-primary)] mt-1">{v}</div>
            </div>
          ))}
        </div>
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Key Insights" subtitle="AI-curated highlights">
          <ul className="space-y-3 text-sm">
            {(data.insights || []).map((i, idx) => (
              <li key={idx} className="flex gap-2">
                <Sparkles size={14} className="dark:text-brand-100 text-brand-600 mt-1 shrink-0" />
                <span className="text-[var(--text-secondary)]">{i}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Recommendations" subtitle="Next-best actions">
          <ul className="space-y-3 text-sm">
            {(data.recommendations || []).map((r, idx) => (
              <li key={idx} className="flex gap-2">
                <ArrowRight size={14} className="text-green-300 mt-1 shrink-0" />
                <span className="text-[var(--text-secondary)]">{r}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Top Categories">
          <table className="data">
            <thead><tr><th>Category</th><th>Revenue</th></tr></thead>
            <tbody>
              {(data.top_categories || []).map((c) => (
                <tr key={c.name}><td>{c.name}</td><td className="font-semibold">₹{Number(c.value).toLocaleString()}</td></tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title="Top Products">
          <table className="data">
            <thead><tr><th>Product</th><th>Revenue</th></tr></thead>
            <tbody>
              {(data.top_products || []).map((p) => (
                <tr key={p.product}><td>{p.product}</td><td className="font-semibold">₹{Number(p.value).toLocaleString()}</td></tr>
              ))}
            </tbody>
          </table>
        </Section>
      </div>

      <Section title="Forecast Outlook" subtitle={`Trend: ${data.forecast?.trend} · ${data.forecast?.projected_change_pct}%`}>
        <table className="data">
          <thead><tr><th>Period</th><th>Forecast</th><th>Lower</th><th>Upper</th></tr></thead>
          <tbody>
            {(data.forecast?.next_periods || []).map((f) => (
              <tr key={f.period}>
                <td>{f.period}</td>
                <td className="font-semibold">₹{Number(f.forecast).toLocaleString()}</td>
                <td className="text-[var(--text-muted)]">₹{Number(f.lower).toLocaleString()}</td>
                <td className="text-[var(--text-muted)]">₹{Number(f.upper).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <FileBarChart size={14} />
        {data.anomalies_detected} anomalies detected during the run. Review them on the Analyze page.
      </div>
    </>
  );
}

export default function Reports() {
  const [period, setPeriod] = useState("executive");
  const [data, setData]     = useState(null);
  const [err, setErr]       = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    setData(null);
    const fetchFn = period === "executive" ? api.report() : api.reportPeriod(period);
    fetchFn
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setErr(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [period]);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (loading || !data) return <Loader label={`Generating ${period} report...`} />;

  const downloadHref = period === "executive"
    ? api.reportDownloadUrl()
    : api.reportPeriodDownloadUrl(period);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Executive Report</h1>
          <p className="text-[var(--text-muted)] text-sm">
            Dataset: {data.dataset} · Generated {new Date(data.generated_at).toLocaleString()}
          </p>
        </div>
        <a className="btn" href={downloadHref} download>
          <Download size={16} /> Download .txt
        </a>
      </header>

      <div className="flex flex-wrap gap-2">
        {PERIODS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setPeriod(id)}
            className={`px-4 py-2 rounded-xl border text-sm flex items-center gap-2 transition
              ${period === id
                ? "bg-gradient-to-r from-brand-500/30 to-purple-500/20 border-brand-500/50 text-white"
                : "bg-[var(--input-bg)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--nav-hover)]"}`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {period === "executive"
        ? <ExecutiveReport data={data} />
        : <PeriodReport data={data} period={period} />}
    </div>
  );
}
