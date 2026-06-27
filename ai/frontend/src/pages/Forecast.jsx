import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ReferenceLine, BarChart, Bar,
} from "recharts";
import { Sparkles, TrendingUp, TrendingDown, Trophy, Brain, Loader2 } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import { DashboardSkeleton } from "../components/Skeleton.jsx";

const TOOLTIP_STYLE = { background: "var(--card-bg)", border: "1px solid var(--border-color)", borderRadius: 10 };

const MODEL_COLORS = ["#a855f7", "#22c55e", "#f59e0b", "#06b6d4", "#ec4899"];

export default function Forecast() {
  const [periods, setPeriods] = useState(6);
  const [metric, setMetric]   = useState("revenue");
  const [data, setData]       = useState(null);
  const [busy, setBusy]       = useState(false);
  const [err, setErr]         = useState(null);

  const load = (p = periods, m = metric) => {
    setBusy(true); setErr(null);
    api.forecastZoo(m, p)
       .then(setData)
       .catch((e) => setErr(e.message))
       .finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!data) return <DashboardSkeleton />;

  if (data.error) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Forecast & Predictions</h1>
          <p className="text-[var(--text-muted)] text-sm">Model zoo: Linear Trend · Random Forest · ARIMA · Prophet</p>
        </header>
        <div className="card text-[var(--text-secondary)] text-sm">{data.error}</div>
      </div>
    );
  }

  const hist = data.history || [];
  const fut  = data.future_periods || [];
  const models = data.models || [];
  const trained = models.filter((m) => m.trained);

  // Find the best model for CI display
  const bestName = data.best_model;
  const best = models.find((m) => m.name === bestName);

  // Merge all series into a single chart dataset
  const allPeriods = [
    ...hist.map((h) => h.period),
    ...fut,
  ];
  const byPeriod = {};
  allPeriods.forEach((p) => { byPeriod[p] = { period: p }; });
  hist.forEach((h) => { if (byPeriod[h.period]) byPeriod[h.period].actual = h.actual; });

  trained.forEach((m) => {
    (m.fitted || []).forEach((v, i) => {
      const p = hist[i]?.period; if (!p) return;
      byPeriod[p] = { ...byPeriod[p], [`${m.name} (fit)`]: v };
    });
    (m.forecast || []).forEach((v, i) => {
      const p = fut[i]; if (!p) return;
      byPeriod[p] = { ...byPeriod[p], [`${m.name} (fc)`]: v };
    });
    // Add confidence interval bounds for the best model
    if (m.name === bestName && m.lower && m.upper) {
      m.lower.forEach((v, i) => {
        const p = fut[i]; if (!p) return;
        byPeriod[p] = { ...byPeriod[p], [`lower_${m.name}`]: v };
      });
      m.upper.forEach((v, i) => {
        const p = fut[i]; if (!p) return;
        byPeriod[p] = { ...byPeriod[p], [`upper_${m.name}`]: v };
      });
    }
  });

  const chartData = Object.values(byPeriod).sort((a, b) => a.period.localeCompare(b.period));

  const bestFc = best?.forecast || [];
  const lastActual = hist.length ? hist[hist.length - 1].actual : 0;
  const projected = bestFc.length ? bestFc[bestFc.length - 1] : lastActual;
  const projectedChange = lastActual > 0 ? ((projected - lastActual) / lastActual) * 100 : 0;
  const trendUp = projectedChange >= 0;
  const TrendIcon = trendUp ? TrendingUp : TrendingDown;
  const trendColor = trendUp ? "text-emerald-300" : "text-red-300";

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Forecast & Predictions</h1>
          <p className="text-[var(--text-muted)] text-sm">
            Model zoo: Linear Trend · Random Forest · ARIMA · Prophet
            {data.has_prophet ? null : <span className="text-[var(--text-muted)]"> · Prophet not installed</span>}
            {data.has_arima   ? null : <span className="text-[var(--text-muted)]"> · ARIMA not installed</span>}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select className="input w-36" value={metric} onChange={(e) => { setMetric(e.target.value); load(periods, e.target.value); }}>
            <option value="revenue">Revenue</option>
            <option value="quantity">Quantity</option>
          </select>
          <select className="input w-32" value={periods} onChange={(e) => { setPeriods(Number(e.target.value)); load(Number(e.target.value), metric); }}>
            {[3, 6, 9, 12].map((n) => <option key={n} value={n}>{n} months</option>)}
          </select>
          <button className="btn" disabled={busy} onClick={() => load()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Re-run
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase flex items-center gap-1">
            Best Model <Trophy size={12} className="text-amber-300" />
          </div>
          <div className="text-xl font-bold mt-1 text-[var(--text-primary)]">{data.best_model || "—"}</div>
          <div className="text-[var(--text-muted)] text-[11px] mt-1">lowest in-sample RMSE</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Best RMSE</div>
          <div className="text-xl sm:text-2xl font-bold mt-1 text-[var(--text-primary)]">
            {data.best_rmse !== null && data.best_rmse !== undefined
              ? Number(data.best_rmse).toLocaleString(undefined, { maximumFractionDigits: 2 })
              : "—"}
          </div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Best MAPE</div>
          <div className="text-xl sm:text-2xl font-bold mt-1 text-[var(--text-primary)]">
            {data.best_mape !== null && data.best_mape !== undefined
              ? Number(data.best_mape).toFixed(2) + "%"
              : "—"}
          </div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Projected ({periods}mo)</div>
          <div className={`text-xl sm:text-2xl font-bold mt-1 flex items-center gap-2 ${trendColor}`}>
            <TrendIcon size={18}/> {projectedChange >= 0 ? "+" : ""}{projectedChange.toFixed(1)}%
          </div>
        </div>
      </div>

      <Section
        title="Forecast Comparison"
        subtitle="Actual history + each model's fit + forecast horizon with 95% confidence interval"
        action={<Brain size={14} className="dark:text-brand-100 text-brand-600" />}
      >
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart data={chartData}>
            <defs>
              <linearGradient id="ciBand" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#a855f7" stopOpacity={0.15}/>
                <stop offset="100%" stopColor="#a855f7" stopOpacity={0.03}/>
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" />
            <XAxis dataKey="period" stroke="var(--text-muted)" fontSize={11} />
            <YAxis stroke="var(--text-muted)" fontSize={11} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-muted)" }} />
            <ReferenceLine
              x={hist[hist.length - 1]?.period}
              stroke="rgba(255,255,255,0.25)"
              strokeDasharray="3 3"
              label={{ value: "forecast →", position: "insideTopRight", fill: "var(--text-muted)", fontSize: 10 }}
            />
            {/* Confidence interval band for best model */}
            {best && best.lower && best.upper && (
              <>
                <Area
                  type="monotone"
                  dataKey={`upper_${best.name}`}
                  stroke="none"
                  fill="transparent"
                  name="95% CI Upper"
                  legendType="none"
                />
                <Area
                  type="monotone"
                  dataKey={`lower_${best.name}`}
                  stroke="none"
                  fill="url(#ciBand)"
                  name="95% Confidence Interval"
                />
              </>
            )}
            <Line type="monotone" dataKey="actual" stroke="#4f6bff" strokeWidth={2.5} dot={{ r: 3 }} name="Actual" />
            {trained.map((m, i) => (
              <Line
                key={`${m.name}-fit`}
                type="monotone"
                dataKey={`${m.name} (fit)`}
                stroke={MODEL_COLORS[i % MODEL_COLORS.length]}
                strokeOpacity={0.35}
                strokeWidth={1}
                dot={false}
                name={`${m.name} (fit)`}
              />
            ))}
            {trained.map((m, i) => (
              <Line
                key={`${m.name}-fc`}
                type="monotone"
                dataKey={`${m.name} (fc)`}
                stroke={MODEL_COLORS[i % MODEL_COLORS.length]}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 3 }}
                name={`${m.name} (forecast)`}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Forecast Metrics" subtitle="RMSE and MAPE on the in-sample fit">
          <div className="overflow-auto scroll-thin">
            <table className="data">
              <thead>
                <tr>
                  <th>Model</th><th className="text-right">RMSE</th><th className="text-right">MAPE</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m) => (
                  <tr key={m.name}>
                    <td className="font-semibold text-[var(--text-primary)]">{m.name}</td>
                    <td className="text-right font-mono text-xs text-[var(--text-secondary)]">
                      {m.metrics?.rmse !== null && m.metrics?.rmse !== undefined
                        ? Number(m.metrics.rmse).toLocaleString(undefined, { maximumFractionDigits: 2 })
                        : "—"}
                    </td>
                    <td className="text-right font-mono text-xs text-[var(--text-secondary)]">
                      {m.metrics?.mape !== null && m.metrics?.mape !== undefined
                        ? Number(m.metrics.mape).toFixed(2) + "%"
                        : "—"}
                    </td>
                    <td>
                      {m.trained
                        ? <span className="badge badge-up">trained</span>
                        : <span className="badge badge-down" title={m.error}>{m.error ? "install required" : "failed"}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title="Forecast Leaderboard"
          subtitle={`Lower RMSE wins · winner: ${data.best_model || "—"}`}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={trained.map((m) => ({
                name: m.name,
                rmse: m.metrics?.rmse || 0,
                mape: m.metrics?.mape || 0,
              }))}
              layout="vertical"
              margin={{ left: 20 }}
            >
              <CartesianGrid stroke="var(--chart-grid)" />
              <XAxis type="number" stroke="var(--text-muted)" fontSize={11} />
              <YAxis type="category" dataKey="name" stroke="var(--text-muted)" fontSize={11} width={120} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-muted)" }} />
              <Bar dataKey="rmse" fill="#a855f7" radius={[0, 6, 6, 0]} name="RMSE" />
            </BarChart>
          </ResponsiveContainer>
        </Section>
      </div>

      <Section
        title={`Best Model: ${data.best_model || "—"} — Forecast with 95% Confidence Interval`}
        subtitle={`${data.best_rmse !== null && data.best_rmse !== undefined ? `RMSE ${Number(data.best_rmse).toFixed(2)} · ` : ""}${data.best_mape !== null && data.best_mape !== undefined ? `MAPE ${Number(data.best_mape).toFixed(2)}%` : ""}`}
      >
        <div className="overflow-auto scroll-thin">
          <table className="data">
            <thead>
              <tr><th>Period</th><th>Forecast</th><th>95% CI Low</th><th>95% CI High</th><th>vs Last Actual</th></tr>
            </thead>
            <tbody>
              {(best?.forecast || []).map((v, i) => {
                const period = fut[i];
                const lo = best?.lower?.[i];
                const hi = best?.upper?.[i];
                const delta = lastActual > 0 ? ((v - lastActual) / lastActual) * 100 : 0;
                return (
                  <tr key={period}>
                    <td>{period}</td>
                    <td className="font-semibold text-[var(--text-primary)]">₹{Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td className="text-[var(--text-muted)] font-mono text-xs">
                      {lo !== undefined ? `₹${Number(lo).toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "—"}
                    </td>
                    <td className="text-[var(--text-muted)] font-mono text-xs">
                      {hi !== undefined ? `₹${Number(hi).toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "—"}
                    </td>
                    <td>
                      <span className={`badge ${delta >= 0 ? "badge-up" : "badge-down"}`}>
                        {delta >= 0 ? "+" : ""}{delta.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
