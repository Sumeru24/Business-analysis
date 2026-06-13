import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ScatterChart, Scatter, ZAxis, Legend, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar, PieChart, Pie, Cell,
} from "recharts";
import { Users, Sparkles, RefreshCw, Activity, Target, TrendingUp } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const PALETTE = ["#4f6bff", "#a855f7", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#84cc16"];

const TOOLTIP_STYLE = {
  background: "var(--tooltip-bg)",
  border: "1px solid var(--tooltip-border)",
  borderRadius: 10,
  color: "var(--text-primary)",
};

function fmtMoney(v) {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (Math.abs(n) >= 1_000_000) return `₹${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
  return `₹${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function fmtInt(v) {
  if (v === null || v === undefined) return "—";
  return Number(v).toLocaleString();
}

export default function Segments() {
  const [k, setK] = useState(4);
  const [rfm, setRfm] = useState(null);
  const [clusters, setClusters] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [activeSegment, setActiveSegment] = useState(null);

  const load = (clusterK = k) => {
    setBusy(true);
    setErr(null);
    Promise.all([api.segmentsRfm(), api.segmentsClusters(clusterK)])
      .then(([r, c]) => {
        setRfm(r);
        setClusters(c);
        if (r?.available && r.segments?.length && !activeSegment) {
          const ranked = [...r.segments].sort((a, b) => b.revenue - a.revenue);
          setActiveSegment(ranked[0].name);
        }
      })
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  const onKChange = (val) => {
    setK(val);
    setBusy(true);
    setErr(null);
    api.segmentsClusters(val)
      .then(setClusters)
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };

  const segmentCustomers = useMemo(() => {
    if (!rfm?.available || !activeSegment) return [];
    return rfm.customers_per_segment?.[activeSegment] || [];
  }, [rfm, activeSegment]);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!rfm || !clusters) return <Loader label="Computing RFM segments and behavioral clusters..." />;

  if (!rfm.available) {
    return (
      <div className="space-y-6">
        <header className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold gradient-text">Customer Segments</h1>
            <p className="text-[var(--text-muted)] text-sm">RFM segmentation and behavioral clustering</p>
          </div>
        </header>
        <div className="card text-[var(--text-secondary)] text-sm">
          {rfm.note || "Upload a dataset with customer and revenue columns to unlock segmentation."}
        </div>
      </div>
    );
  }

  const radarData = (clusters.clusters || []).map((c) => {
    const z = c.centroid_zscores || {};
    return {
      cluster: c.name,
      Recency: Math.max(0, Math.min(2, 1 - (z.recency_days || 0))),
      Frequency: Math.max(0, Math.min(2, (z.frequency || 0) + 1)),
      Monetary: Math.max(0, Math.min(2, (z.monetary || 0) + 1)),
      AOV: Math.max(0, Math.min(2, (z.avg_order_value || 0) + 1)),
      Variety: Math.max(0, Math.min(2, (z.unique_products || 0) + 1)),
    };
  });

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Customer Segments</h1>
          <p className="text-[var(--text-muted)] text-sm">
            Dataset: {rfm.dataset || "—"} · RFM tiers + KMeans behavioral clusters
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[var(--text-muted)] text-xs uppercase tracking-wide">Clusters (k)</label>
          <select
            className="input w-24"
            value={k}
            onChange={(e) => onKChange(Number(e.target.value))}
          >
            {[2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <button className="btn" disabled={busy} onClick={() => load()}>
            <RefreshCw size={16} /> Re-run
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs uppercase tracking-wide">
            <span>Total Customers</span>
            <Users size={16} />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">{fmtInt(rfm.total_customers)}</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Unique buyers in dataset</div>
        </div>
        <div className="kpi-card">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs uppercase tracking-wide">
            <span>Avg Spend / Customer</span>
            <TrendingUp size={16} />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">{fmtMoney(rfm.avg_monetary_per_customer)}</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Lifetime monetary value</div>
        </div>
        <div className="kpi-card">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs uppercase tracking-wide">
            <span>Avg Frequency</span>
            <Activity size={16} />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">{rfm.avg_frequency}</div>
          <div className="text-[var(--text-muted)] text-xs mt-1">Orders per customer</div>
        </div>
        <div className="kpi-card">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs uppercase tracking-wide">
            <span>Avg Recency</span>
            <Target size={16} />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {rfm.avg_recency_days !== null ? `${rfm.avg_recency_days}d` : "—"}
          </div>
          <div className="text-[var(--text-muted)] text-xs mt-1">
            {rfm.has_recency ? "Days since last purchase" : "No date column detected"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Section title="RFM Tier Distribution" subtitle="Customer count per segment" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={rfm.segments}>
              <CartesianGrid stroke="var(--chart-grid)" />
              <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
              <YAxis stroke="var(--text-muted)" fontSize={11} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name, ctx) => {
                  if (name === "count") return [fmtInt(value), "Customers"];
                  return [value, name];
                }}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                {rfm.segments.map((_, i) => (
                  <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Section>

        <Section title="Revenue Share" subtitle="By RFM tier">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={rfm.segments}
                dataKey="revenue"
                nameKey="name"
                innerRadius={55}
                outerRadius={95}
              >
                {rfm.segments.map((_, i) => (
                  <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value) => fmtMoney(value)}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-muted)" }} />
            </PieChart>
          </ResponsiveContainer>
        </Section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section
          title="Behavioral Cluster Map"
          subtitle={`PCA of ${clusters.feature_names.length} features · ${clusters.k} clusters${clusters.silhouette_score !== null ? ` · silhouette ${clusters.silhouette_score}` : ""}`}
        >
          {clusters.points?.length ? (
            <ResponsiveContainer width="100%" height={340}>
              <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
                <CartesianGrid stroke="var(--chart-grid)" />
                <XAxis type="number" dataKey="x" name="PC1" stroke="var(--text-muted)" fontSize={11} />
                <YAxis type="number" dataKey="y" name="PC2" stroke="var(--text-muted)" fontSize={11} />
                <ZAxis range={[40, 160]} />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name, ctx) => {
                    if (name === "cluster") return [`Cluster ${Number(value) + 1}`, "Group"];
                    if (name === "x") return [Number(value).toFixed(2), "PC1"];
                    if (name === "y") return [Number(value).toFixed(2), "PC2"];
                    if (name === "monetary") return [fmtMoney(value), "Spend"];
                    if (name === "frequency") return [fmtInt(value), "Orders"];
                    return [value, name];
                  }}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.customer ? `Customer ${payload[0].payload.customer}` : ""
                  }
                />
                {clusters.clusters.map((c) => {
                  const points = clusters.points.filter((p) => p.cluster === c.id);
                  return (
                    <Scatter
                      key={c.id}
                      name={c.name}
                      data={points}
                      fill={PALETTE[c.id % PALETTE.length]}
                      fillOpacity={0.7}
                    />
                  );
                })}
                <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-muted)" }} />
              </ScatterChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-[var(--text-muted)] text-sm">Not enough customers to cluster.</p>
          )}
        </Section>

        <Section
          title="Cluster Feature Profile"
          subtitle="Z-score centroids (normalized)"
        >
          {radarData.length ? (
            <ResponsiveContainer width="100%" height={340}>
              <RadarChart data={radarData} outerRadius={110}>
                <PolarGrid stroke="var(--chart-grid)" />
                <PolarAngleAxis dataKey="cluster" stroke="var(--text-muted)" fontSize={11} />
                <PolarRadiusAxis stroke="var(--text-muted)" fontSize={10} angle={30} />
                {clusters.clusters.map((c) => (
                  <Radar
                    key={c.id}
                    name={c.name}
                    dataKey={c.name}
                    stroke={PALETTE[c.id % PALETTE.length]}
                    fill={PALETTE[c.id % PALETTE.length]}
                    fillOpacity={0.15}
                  />
                ))}
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-muted)" }} />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-[var(--text-muted)] text-sm">No cluster profile available.</p>
          )}
        </Section>
      </div>

      <Section
        title="RFM Tiers"
        subtitle="Click a tier to inspect its customers"
        action={
          <span className="badge flex items-center gap-1">
            <Sparkles size={12} /> {rfm.segments.length} tiers
          </span>
        }
      >
        <div className="overflow-auto scroll-thin">
          <table className="data">
            <thead>
              <tr>
                <th>Tier</th>
                <th>Customers</th>
                <th>% of Base</th>
                <th>Revenue</th>
                <th>% Revenue</th>
                <th>Avg Spend</th>
                <th>Avg Orders</th>
                <th>Avg Recency</th>
                <th>Profile</th>
              </tr>
            </thead>
            <tbody>
              {rfm.segments
                .slice()
                .sort((a, b) => b.revenue - a.revenue)
                .map((s) => {
                  const isActive = activeSegment === s.name;
                  return (
                    <tr
                      key={s.name}
                      onClick={() => setActiveSegment(s.name)}
                      className={isActive ? "bg-[var(--input-bg)]" : "hover:bg-[var(--nav-hover)] cursor-pointer"}
                    >
                      <td>
                        <span className="font-semibold text-[var(--text-primary)]">{s.name}</span>
                      </td>
                      <td className="text-[var(--text-secondary)]">{fmtInt(s.count)}</td>
                      <td className="text-[var(--text-muted)]">{s.pct_customers}%</td>
                      <td className="text-[var(--text-secondary)]">{fmtMoney(s.revenue)}</td>
                      <td>
                        <span className={`badge ${s.pct_revenue > 25 ? "badge-up" : ""}`}>
                          {s.pct_revenue}%
                        </span>
                      </td>
                      <td className="text-[var(--text-muted)]">{fmtMoney(s.avg_monetary)}</td>
                      <td className="text-[var(--text-muted)]">{s.avg_frequency}</td>
                      <td className="text-[var(--text-muted)]">
                        {s.avg_recency_days !== null ? `${s.avg_recency_days}d` : "—"}
                      </td>
                      <td className="text-[var(--text-muted)] text-xs max-w-[280px]">{s.description}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title={`Customers in "${activeSegment}"`}
        subtitle={
          rfm.has_recency
            ? "Sorted by lifetime spend · R = recency score (5 = most recent), F = frequency, M = monetary"
            : "Sorted by lifetime spend · F = frequency, M = monetary (no date column → no recency)"
        }
        action={
          <span className="badge">{segmentCustomers.length} customers</span>
        }
      >
        {segmentCustomers.length === 0 ? (
          <p className="text-[var(--text-muted)] text-sm">No customers in this tier.</p>
        ) : (
          <div className="overflow-auto scroll-thin" style={{ maxHeight: 420 }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Lifetime Spend</th>
                  <th>Orders</th>
                  <th>Recency (days)</th>
                  <th>R</th>
                  <th>F</th>
                  <th>M</th>
                </tr>
              </thead>
              <tbody>
                {segmentCustomers.slice(0, 200).map((c) => (
                  <tr key={c.customer}>
                    <td className="font-semibold text-[var(--text-primary)]">{c.customer}</td>
                    <td className="text-[var(--text-secondary)]">{fmtMoney(c.monetary)}</td>
                    <td className="text-[var(--text-secondary)]">{c.frequency}</td>
                    <td className="text-[var(--text-muted)]">
                      {c.recency_days !== null ? c.recency_days : "—"}
                    </td>
                    <td>
                      <span className="badge">{c.r_score ?? "—"}</span>
                    </td>
                    <td>
                      <span className="badge">{c.f_score ?? "—"}</span>
                    </td>
                    <td>
                      <span className="badge">{c.m_score ?? "—"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {segmentCustomers.length > 200 && (
              <p className="text-[var(--text-muted)] text-xs mt-2">
                Showing top 200 of {segmentCustomers.length} customers.
              </p>
            )}
          </div>
        )}
      </Section>

      <Section title="Behavioral Clusters" subtitle={`KMeans with k=${clusters.k}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clusters.clusters.map((c) => (
            <div key={c.id} className="card border-[var(--border-color)]">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ background: PALETTE[c.id % PALETTE.length] }}
                  />
                  <span className="font-semibold text-[var(--text-primary)]">{c.name}</span>
                </div>
                <span className="badge">{c.pct_customers}%</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-[var(--text-muted)] uppercase tracking-wide">Customers</div>
                  <div className="text-[var(--text-primary)] font-semibold text-base">{fmtInt(c.count)}</div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)] uppercase tracking-wide">Revenue</div>
                  <div className="text-[var(--text-primary)] font-semibold text-base">{fmtMoney(c.total_revenue)}</div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)] uppercase tracking-wide">Avg Spend</div>
                  <div className="text-[var(--text-secondary)]">{fmtMoney(c.avg_monetary)}</div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)] uppercase tracking-wide">Avg Orders</div>
                  <div className="text-[var(--text-secondary)]">{c.avg_frequency}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-[var(--text-muted)] uppercase tracking-wide">Avg Recency</div>
                  <div className="text-[var(--text-secondary)]">
                    {c.avg_recency_days !== null ? `${c.avg_recency_days} days` : "—"}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
