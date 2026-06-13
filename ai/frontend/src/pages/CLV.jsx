import React, { useEffect, useState } from "react";
import {
  Gem, RefreshCw, Sparkles, Users, TrendingUp, Award, Target,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ScatterChart, Scatter, ZAxis, Cell, PieChart, Pie, Legend,
} from "recharts";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const TIER_COLORS = {
  Platinum: "#c084fc",
  Gold:     "#f59e0b",
  Silver:   "#aab1c5",
  Bronze:   "#92400e",
};

const TABS = [
  { id: "predict",  label: "CLV Predictions", icon: TrendingUp },
  { id: "rfm",      label: "RFM Scores",      icon: Target },
  { id: "segments", label: "Value Segments",  icon: Award },
];

function fmtMoney(v) {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (Math.abs(n) >= 1_000_000) return `₹${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
  return `₹${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

const TOOLTIP_STYLE = {
  background: "var(--tooltip-bg)",
  border: "1px solid var(--tooltip-border)",
  borderRadius: 10,
  color: "var(--text-primary)",
};

function TierBadge({ tier }) {
  const c = TIER_COLORS[tier] || "#aab1c5";
  return (
    <span
      className="badge"
      style={{ background: `${c}22`, color: c, borderColor: `${c}55` }}
    >
      {tier}
    </span>
  );
}

export default function CLV() {
  const [tab, setTab] = useState("predict");
  const [rfm, setRfm]           = useState(null);
  const [predict, setPredict]   = useState(null);
  const [segs, setSegs]         = useState(null);
  const [err, setErr]           = useState(null);
  const [busy, setBusy]         = useState(false);
  const [k, setK]               = useState(4);

  const load = (clusterK = k) => {
    setBusy(true); setErr(null);
    Promise.all([api.clvRfm(200), api.clvPredict(50), api.clvSegments(clusterK)])
      .then(([r, p, s]) => { setRfm(r); setPredict(p); setSegs(s); })
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!rfm || !predict || !segs) return <Loader label="Computing RFM scoring, CLV, and value tiers..." />;

  if (!predict.available) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Customer Lifetime Value</h1>
          <p className="text-[var(--text-muted)] text-sm">RFM scoring · CLV prediction · High-value detection</p>
        </header>
        <div className="card text-[var(--text-secondary)] text-sm">
          {predict.note || rfm.note || "Need customer + revenue columns to compute CLV."}
        </div>
      </div>
    );
  }

  const summary = predict.summary || {};
  const tierData = Object.entries(summary.tier_distribution || {}).map(([name, value]) => ({
    name, value, color: TIER_COLORS[name] || "#aab1c5",
  }));
  const highValue = predict.high_value_customers || [];
  const portfolioPct = summary.portfolio_clv
    ? Math.min(100, (highValue.reduce((s, c) => s + (c.clv_total || 0), 0) / summary.portfolio_clv) * 100)
    : 0;

  const onKChange = (val) => {
    setK(val);
    setBusy(true);
    api.clvSegments(val).then(setSegs).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Customer Lifetime Value</h1>
          <p className="text-[var(--text-muted)] text-sm">
            RFM scoring · CLV prediction ({summary.prediction_horizon_months || 12}-month horizon) · Platinum/Gold/Silver/Bronze tiers
          </p>
        </div>
        <button className="btn" disabled={busy} onClick={() => load()}>
          <RefreshCw size={16} className={busy ? "animate-spin" : ""} /> Refresh
        </button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Portfolio CLV</div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{fmtMoney(summary.portfolio_clv)}</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Historical + {summary.prediction_horizon_months || 12}-mo predicted</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Avg CLV / Customer</div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{fmtMoney(summary.avg_clv)}</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Median {fmtMoney(summary.median_clv)}</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Top CLV</div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{fmtMoney(summary.top_clv)}</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Single highest-value customer</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">High-Value Concentration</div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{portfolioPct.toFixed(1)}%</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Share of CLV from Platinum+Gold</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl border text-sm flex items-center gap-2 transition
              ${tab === id
                ? "bg-gradient-to-r from-brand-500/30 to-purple-500/20 border-brand-500/50 text-white"
                : "bg-[var(--input-bg)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--nav-hover)]"}`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab === "predict" && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Section title="CLV Distribution" subtitle="Predicted + historical per high-value customer">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={highValue.slice(0, 25).map((c) => ({
                  name: c.customer,
                  historical: c.clv_historical,
                  predicted: c.clv_predicted,
                }))}>
                  <CartesianGrid stroke="var(--chart-grid)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={10} angle={-30} textAnchor="end" height={60} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(v) => fmtMoney(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: "#aab1c5" }} />
                  <Bar dataKey="historical" stackId="clv" fill="#4f6bff" name="Historical" />
                  <Bar dataKey="predicted"  stackId="clv" fill="#a855f7" name="Predicted" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Section>

            <Section title="Value Tier Mix" subtitle="Customer count per tier">
              {tierData.length ? (
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie data={tierData} dataKey="value" nameKey="name" outerRadius={110} innerRadius={55}>
                      {tierData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(v, n) => [v, n]}
                    />
<Legend wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-[var(--text-muted)] text-sm">No tier data.</p>
              )}
            </Section>
          </div>

          <Section
            title="High-Value Customers"
            subtitle="Platinum & Gold tier — next-best-action per customer"
            action={<span className="badge flex items-center gap-1"><Gem size={12} /> {highValue.length} customers</span>}
          >
            <div className="overflow-auto scroll-thin" style={{ maxHeight: 520 }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Customer</th><th>Tier</th><th>Lifetime Spend</th>
                    <th>Predicted CLV</th><th>Total CLV</th>
                    <th>AOV</th><th>Orders/mo</th>
                    <th>R/F/M</th><th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {highValue.map((c, i) => (
                    <tr key={`${c.customer}-${i}`}>
                      <td className="font-semibold text-[var(--text-primary)]">{c.customer}</td>
                      <td><TierBadge tier={c.value_tier} /></td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(c.monetary)}</td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(c.clv_predicted)}</td>
                      <td className="font-semibold text-[var(--text-primary)]">{fmtMoney(c.clv_total)}</td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(c.aov)}</td>
                      <td className="text-[var(--text-secondary)]">{c.orders_per_month}</td>
                      <td className="text-[var(--text-muted)] text-xs">
                        {c.r_score ?? "—"} / {c.f_score ?? "—"} / {c.m_score ?? "—"}
                      </td>
                      <td className="text-[var(--text-secondary)] text-xs max-w-[260px]">{c.next_best_action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </>
      )}

      {tab === "rfm" && rfm.available && (
        <Section
          title="Top RFM Scores"
          subtitle={`${rfm.total_customers} total customers · sorted by composite RFM`}
          action={<span className="badge flex items-center gap-1"><Users size={12} /> {rfm.scores.length} shown</span>}
        >
          <div className="overflow-auto scroll-thin" style={{ maxHeight: 600 }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Customer</th><th>RFM</th><th>R</th><th>F</th><th>M</th>
                  <th>Recency (days)</th><th>Frequency</th><th>Monetary</th>
                </tr>
              </thead>
              <tbody>
                {rfm.scores.map((s, i) => (
                  <tr key={`${s.customer}-${i}`}>
                    <td className="font-semibold text-[var(--text-primary)]">{s.customer}</td>
                    <td>
                      <span className="badge badge-up">
                        {s.rfm_score !== null ? Number(s.rfm_score).toFixed(0) : "—"}
                      </span>
                    </td>
                    <td><span className="badge">{s.r_score ?? "—"}</span></td>
                    <td><span className="badge">{s.f_score ?? "—"}</span></td>
                    <td><span className="badge">{s.m_score ?? "—"}</span></td>
                    <td className="text-[var(--text-secondary)]">{s.recency_days ?? "—"}</td>
                    <td className="text-[var(--text-secondary)]">{s.frequency}</td>
                    <td className="text-[var(--text-secondary)]">{fmtMoney(s.monetary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {tab === "rfm" && !rfm.available && (
        <div className="card text-[var(--text-secondary)] text-sm">{rfm.note || "RFM data unavailable."}</div>
      )}

      {tab === "segments" && segs.available && (
        <>
          <div className="flex items-center gap-2">
            <label className="text-[var(--text-muted)] text-xs uppercase tracking-wide">Clusters (k)</label>
            <select className="input w-24" value={k} onChange={(e) => onKChange(Number(e.target.value))}>
              {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Section title="CLV vs Frequency" subtitle="Bubble size = monetary value">
              <ResponsiveContainer width="100%" height={340}>
                <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
                  <CartesianGrid stroke="var(--chart-grid)" />
                  <XAxis type="number" dataKey="clv_predicted" name="Predicted CLV" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis type="number" dataKey="frequency" name="Orders" stroke="var(--text-muted)" fontSize={11} />
                  <ZAxis type="number" dataKey="monetary" range={[40, 240]} name="Spend" />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value, name) => {
                      if (name === "Predicted CLV" || name === "Spend") return [fmtMoney(value), name];
                      return [value, name];
                    }}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.customer ? `Customer ${payload[0].payload.customer}` : ""
                    }
                  />
                  <Scatter
                    data={highValue.map((c) => ({
                      customer: c.customer,
                      clv_predicted: c.clv_predicted,
                      frequency: c.frequency,
                      monetary: c.monetary,
                      tier: c.value_tier,
                    }))}
                    shape={(props) => {
                      const { cx, cy, payload } = props;
                      const r = Math.max(4, Math.min(14, Math.sqrt(payload.monetary || 1) / 6));
                      return (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={TIER_COLORS[payload.tier] || "#a855f7"}
                          fillOpacity={0.75}
                          stroke="white"
                          strokeOpacity={0.2}
                        />
                      );
                    }}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </Section>

            <Section title="Value Segments" subtitle="Behavioral clusters ranked by avg spend">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {segs.segments
                  .slice()
                  .sort((a, b) => b.avg_monetary - a.avg_monetary)
                  .map((s, i) => (
                    <div key={s.segment} className="card border-[var(--border-color)]">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ background: TIER_COLORS[s.tier] || "#aab1c5" }}
                          />
                          <span className="font-semibold text-[var(--text-primary)]">Segment {s.segment + 1}</span>
                        </div>
                        <TierBadge tier={s.tier} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <div className="text-[var(--text-muted)] uppercase">Customers</div>
                          <div className="text-[var(--text-primary)] font-semibold text-base">{s.count}</div>
                        </div>
                        <div>
                          <div className="text-[var(--text-muted)] uppercase">Avg Spend</div>
                          <div className="text-[var(--text-primary)] font-semibold text-base">{fmtMoney(s.avg_monetary)}</div>
                        </div>
                        <div>
                          <div className="text-[var(--text-muted)] uppercase">Avg Frequency</div>
                          <div className="text-[var(--text-secondary)]">{s.avg_frequency}</div>
                        </div>
                        <div>
                          <div className="text-[var(--text-muted)] uppercase">Avg Recency</div>
                          <div className="text-[var(--text-secondary)]">
                            {s.avg_recency_days !== null ? `${s.avg_recency_days}d` : "—"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </Section>
          </div>
        </>
      )}

      {tab === "segments" && !segs.available && (
        <div className="card text-[var(--text-secondary)] text-sm">{segs.note || "Value segments unavailable."}</div>
      )}

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <Sparkles size={14} className="text-purple-300" />
        CLV = AOV × orders/month × horizon × recency_factor. Tier percentiles: Platinum ≥ 85 · Gold ≥ 60 · Silver ≥ 30 · Bronze &lt; 30.
      </div>
    </div>
  );
}
