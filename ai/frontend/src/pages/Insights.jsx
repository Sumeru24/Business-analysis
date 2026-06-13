import React, { useEffect, useState } from "react";
import {
  Lightbulb, AlertTriangle, Sparkles, TrendingUp, TrendingDown,
  Rocket, Globe, Users, Package, Map, Shield, RefreshCw, AlertCircle, ShoppingCart,
} from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const ICONS = {
  rocket:      Rocket,
  trending_up: TrendingUp,
  trending_down: TrendingDown,
  shield:      Shield,
  alert:       AlertCircle,
  users:       Users,
  globe:       Globe,
  map:         Map,
  package:     Package,
  cart:        ShoppingCart,
  sparkles:    Sparkles,
};

const SEVERITY_STYLES = {
  high:   { dot: "bg-red-400",    badge: "badge-down",       label: "High" },
  medium: { dot: "bg-amber-400",  badge: "border-amber-400/40 text-amber-200", label: "Medium" },
  low:    { dot: "bg-emerald-400",badge: "badge-up",         label: "Low" },
};

function InsightIcon({ name, className = "w-5 h-5" }) {
  const Cmp = ICONS[name] || Sparkles;
  return <Cmp className={className} />;
}

function timeAgo(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return d.toLocaleString();
}

export default function Insights() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setBusy(true); setErr(null);
    api.insights()
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!data) return <Loader label="Generating automated insights..." />;

  if (!data.available) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Automated Insights</h1>
          <p className="text-[var(--text-muted)] text-sm">Google Analytics-style intelligence on every refresh</p>
        </header>
        <div className="card text-[var(--text-secondary)] text-sm">{data.note || "No dataset loaded."}</div>
      </div>
    );
  }

  const top = data.top_insight || {};
  const trendUp = top.type === "growth" || top.type === "regional_growth" || top.type === "category_growth";
  const TrendIcon = trendUp ? TrendingUp : (top.type === "decline" ? TrendingDown : Sparkles);
  const trendColor = trendUp ? "text-emerald-300" : (top.type === "decline" ? "text-red-300" : "text-[var(--text-secondary)]");

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Automated Insights</h1>
          <p className="text-[var(--text-muted)] text-sm">
            Dataset: {data.dataset || "—"} · Refreshed {timeAgo(data.generated_at)}
          </p>
        </div>
        <button className="btn" disabled={busy} onClick={load}>
          <RefreshCw size={16} className={busy ? "animate-spin" : ""} /> Refresh
        </button>
      </header>

      <div className="card relative overflow-hidden border-brand-500/30">
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-purple-500/15 blur-3xl" />
        <div className="relative flex items-start gap-4">
          <div className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-400/30 to-pink-500/20 border border-amber-300/30">
            <Lightbulb className="text-amber-200" size={22} />
          </div>
          <div className="flex-1">
            <div className="text-[11px] uppercase tracking-widest text-amber-200/80 font-semibold">Top Insight</div>
            <h2 className={`mt-1 text-2xl font-bold ${trendColor}`}>{top.headline}</h2>
            <p className="text-[var(--text-secondary)] mt-2 leading-relaxed">{top.detail}</p>
            {top.metric_value !== undefined && top.metric_value !== null && (
              <div className="mt-3 flex items-center gap-2">
                <span className="badge flex items-center gap-1">
                  <TrendIcon size={12} />
                  {top.metric_label}: {Number(top.metric_value).toFixed(1)}%
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section
          title="Warnings"
          subtitle="Declines, churn risk, anomalies"
          action={<span className="badge flex items-center gap-1"><AlertTriangle size={12} /> {data.warnings.length}</span>}
        >
          <ul className="space-y-3">
            {data.warnings.map((w, i) => {
              const sev = SEVERITY_STYLES[w.severity] || SEVERITY_STYLES.medium;
              return (
                <li key={i} className="flex gap-3 p-3 rounded-xl border border-[var(--border-color)] bg-[var(--input-bg)] hover:bg-[var(--nav-hover)] transition">
                  <div className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-[var(--input-bg)] border border-[var(--border-color)]">
                    <InsightIcon name={w.icon} className="w-4 h-4 text-[var(--text-secondary)]" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[var(--text-primary)]">{w.title}</span>
                      <span className={`badge ${sev.badge}`}>{sev.label}</span>
                    </div>
                    <p className="text-[var(--text-secondary)] text-sm mt-1 leading-relaxed">{w.detail}</p>
                  </div>
                  <span className={`w-2 h-2 mt-3 rounded-full ${sev.dot}`} />
                </li>
              );
            })}
          </ul>
        </Section>

        <Section
          title="Opportunities"
          subtitle="Growth pockets worth chasing"
          action={<span className="badge badge-up flex items-center gap-1"><Sparkles size={12} /> {data.opportunities.length}</span>}
        >
          <ul className="space-y-3">
            {data.opportunities.map((o, i) => (
              <li key={i} className="flex gap-3 p-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.03] hover:bg-emerald-400/[0.06] transition">
                <div className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-emerald-400/15 border border-emerald-300/25">
                  <InsightIcon name={o.icon} className="w-4 h-4 text-emerald-200" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[var(--text-primary)]">{o.title}</span>
                    {o.score > 0 && <span className="badge badge-up">score {Number(o.score).toFixed(1)}</span>}
                  </div>
                  <p className="text-[var(--text-secondary)] text-sm mt-1 leading-relaxed">{o.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <Lightbulb size={14} className="text-amber-300" />
        Insights are recomputed from the active dataset on every refresh. Numbers are grounded in your data — no fabrication.
      </div>
    </div>
  );
}
