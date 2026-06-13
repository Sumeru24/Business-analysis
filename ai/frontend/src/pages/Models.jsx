import React, { useEffect, useMemo, useState } from "react";
import {
  Brain, Sparkles, RefreshCw, BarChart3, LineChart as LineIcon,
  Trophy, Search, Database, Cpu, Activity,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ComposedChart, Line, Area, ReferenceLine,
} from "recharts";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

const TABS = [
  { id: "classification", label: "Classification", icon: BarChart3, desc: "Logistic Regression, Random Forest, Extra Trees, Gradient Boosting, XGBoost" },
  { id: "regression",     label: "Regression",     icon: Activity,  desc: "Linear, Random Forest, Gradient Boosting, ElasticNet, XGBoost" },
  { id: "forecasting",    label: "Forecasting",    icon: LineIcon,  desc: "Linear Trend, Prophet, ARIMA, Random Forest" },
];

const TOOLTIP_STYLE = {
  background: "#1a1f37",
  border: "1px solid #ffffff22",
  borderRadius: 10,
};

function MetricCell({ value, fmt = (v) => v === null || v === undefined ? "—" : Number(v).toFixed(3), better = "higher" }) {
  if (value === null || value === undefined) return <span className="text-[var(--text-muted)]">—</span>;
  return <span className="text-[var(--text-secondary)] font-mono text-xs">{fmt(value)}</span>;
}

function ModelLeaderboard({ rows, metricKey, fmt = (v) => Number(v).toFixed(3), better = "higher" }) {
  if (!rows?.length) return <p className="text-[var(--text-muted)] text-sm">No models trained yet.</p>;
  const trained = rows.filter((r) => r.trained);
  if (!trained.length) {
    return (
      <ul className="text-sm space-y-1">
        {rows.map((r) => (
          <li key={r.name} className="text-red-300">
            <span className="font-semibold">{r.name}:</span> {r.error || "Failed"}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="overflow-auto scroll-thin">
      <table className="data">
        <thead>
          <tr>
            <th>Model</th>
            <th className="text-right">{metricKey}</th>
            <th className="text-right">Train / Test</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {trained.map((r) => (
            <tr key={r.name}>
              <td className="font-semibold text-[var(--text-primary)]">{r.name}</td>
              <td className="text-right">
                <span className="badge">{fmt(r.metrics?.[metricKey])}</span>
              </td>
              <td className="text-right text-[var(--text-secondary)] text-xs">{r.n_train} / {r.n_test}</td>
              <td>
                <span className="badge badge-up">trained</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClassificationMetrics({ models }) {
  if (!models?.length) return null;
  const trained = models.filter((m) => m.trained);
  if (!trained.length) return null;
  return (
    <div className="overflow-auto scroll-thin">
      <table className="data">
        <thead>
          <tr>
            <th>Model</th>
            <th className="text-right">Accuracy</th>
            <th className="text-right">Precision</th>
            <th className="text-right">Recall</th>
            <th className="text-right">F1</th>
            <th className="text-right">ROC AUC</th>
          </tr>
        </thead>
        <tbody>
          {trained.map((m) => (
            <tr key={m.name}>
              <td className="font-semibold text-[var(--text-primary)]">{m.name}</td>
              <td className="text-right"><MetricCell value={m.metrics?.accuracy} fmt={(v) => (v * 100).toFixed(1) + "%"} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.precision} fmt={(v) => (v * 100).toFixed(1) + "%"} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.recall}    fmt={(v) => (v * 100).toFixed(1) + "%"} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.f1}        fmt={(v) => (v * 100).toFixed(1) + "%"} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.roc_auc}   fmt={(v) => (v * 100).toFixed(1) + "%"} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RegressionMetrics({ models }) {
  if (!models?.length) return null;
  const trained = models.filter((m) => m.trained);
  if (!trained.length) return null;
  return (
    <div className="overflow-auto scroll-thin">
      <table className="data">
        <thead>
          <tr>
            <th>Model</th>
            <th className="text-right">R²</th>
            <th className="text-right">MAE</th>
            <th className="text-right">RMSE</th>
          </tr>
        </thead>
        <tbody>
          {trained.map((m) => (
            <tr key={m.name}>
              <td className="font-semibold text-[var(--text-primary)]">{m.name}</td>
              <td className="text-right"><MetricCell value={m.metrics?.r2} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.mae} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.rmse} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ForecastingMetrics({ models }) {
  if (!models?.length) return null;
  const trained = models.filter((m) => m.trained);
  if (!trained.length) {
    return (
      <ul className="text-sm space-y-1">
        {models.map((m) => (
          <li key={m.name} className="text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">{m.name}:</span>{" "}
            {m.error || "Unavailable"}
            {m.name === "Prophet" && <span className="ml-2 text-[var(--text-muted)] text-xs">install with <code>pip install prophet</code></span>}
            {m.name === "ARIMA"   && <span className="ml-2 text-[var(--text-muted)] text-xs">install with <code>pip install statsmodels</code></span>}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="overflow-auto scroll-thin">
      <table className="data">
        <thead>
          <tr><th>Model</th><th className="text-right">RMSE</th><th className="text-right">MAPE %</th></tr>
        </thead>
        <tbody>
          {trained.map((m) => (
            <tr key={m.name}>
              <td className="font-semibold text-[var(--text-primary)]">{m.name}</td>
              <td className="text-right"><MetricCell value={m.metrics?.rmse} /></td>
              <td className="text-right"><MetricCell value={m.metrics?.mape} fmt={(v) => Number(v).toFixed(2) + "%"} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FeatureImportance({ items }) {
  if (!items?.length) return <p className="text-[var(--text-muted)] text-sm">No feature importance available.</p>;
  return (
    <div className="space-y-2">
      {items.map((f) => {
        const max = Math.max(...items.map((x) => x.importance), 0.0001);
        const w = (f.importance / max) * 100;
        return (
          <div key={f.feature} className="flex items-center gap-3">
            <div className="w-44 text-[var(--text-secondary)] text-xs">{f.feature}</div>
            <div className="flex-1 h-2 bg-[var(--input-bg)] rounded overflow-hidden">
              <div
                className="h-full rounded bg-gradient-to-r from-brand-500 to-purple-500"
                style={{ width: `${w}%` }}
              />
            </div>
            <div className="w-16 text-right text-xs text-[var(--text-secondary)] font-mono">
              {(f.importance * 100).toFixed(1)}%
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Models() {
  const [tab, setTab] = useState("classification");
  const [analyze, setAnalyze] = useState(null);
  const [err, setErr] = useState(null);

  // Classification / regression shared state
  const [target, setTarget]   = useState("");
  const [features, setFeatures] = useState([]);
  const [result, setResult]   = useState(null);
  const [busy, setBusy]       = useState(false);
  const [taskType, setTaskType] = useState("classification");

  // Forecasting state
  const [forecastMetric, setForecastMetric] = useState("revenue");
  const [forecastPeriods, setForecastPeriods] = useState(6);
  const [forecast, setForecast] = useState(null);
  const [forecastBusy, setForecastBusy] = useState(false);

  useEffect(() => {
    api.analyze()
      .then((d) => {
        setAnalyze(d);
        setTaskType(tab);
      })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => { setTaskType(tab); setResult(null); }, [tab]);

  // Auto-run forecast when the forecasting tab is opened
  useEffect(() => { if (tab === "forecasting" && !forecast) runForecast(); /* eslint-disable-next-line */ }, [tab]);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!analyze) return <Loader label="Loading dataset summary..." />;

  const cols = Object.keys(analyze.summary?.column_types || {});
  const numericCols = Object.keys(analyze.summary?.numeric_summary || {});

  const toggleFeature = (c) =>
    setFeatures((f) => f.includes(c) ? f.filter((x) => x !== c) : [...f, c]);

  const runSupervised = async () => {
    if (!target) return;
    setBusy(true); setResult(null); setErr(null);
    try {
      const fn = taskType === "classification" ? api.trainClassifier : api.trainRegressor;
      const r = await fn({ target, features });
      setResult(r);
    } catch (e) {
      setResult({ error: e.message });
    } finally {
      setBusy(false);
    }
  };

  const runForecast = async () => {
    setForecastBusy(true); setForecast(null); setErr(null);
    try {
      const r = await api.forecastZoo(forecastMetric, forecastPeriods);
      setForecast(r);
    } catch (e) {
      setForecast({ error: e.message });
    } finally {
      setForecastBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold gradient-text">Model Training</h1>
          <p className="text-[var(--text-muted)] text-sm">Train, compare, and evaluate multiple algorithms side-by-side</p>
        </div>
        <span className="badge flex items-center gap-1">
          <Cpu size={12} /> {analyze.summary.rows.toLocaleString()} rows · {analyze.summary.columns} cols
        </span>
      </header>

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon, desc }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl border text-sm flex items-center gap-2 transition
              ${tab === id
                ? "bg-gradient-to-r from-brand-500/30 to-purple-500/20 border-brand-500/50 text-white"
                : "bg-[var(--input-bg)] border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--nav-hover)]"}`}
            title={desc}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab !== "forecasting" && (
        <>
          <Section title="Training Setup" subtitle={`${taskType === "classification" ? "Classification" : "Regression"} model zoo`}>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-[var(--text-muted)] uppercase">Target column</label>
                <select className="input mt-1" value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option value="">— select —</option>
                  {cols.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <p className="text-[var(--text-muted)] text-xs mt-1">
                  {taskType === "classification"
                    ? "Target must be categorical with 2+ classes."
                    : "Target must be numeric with at least 5 distinct values."}
                </p>

                <label className="text-xs text-[var(--text-muted)] uppercase mt-4 block">Feature columns (optional)</label>
                <div className="flex flex-wrap gap-2 mt-2 max-h-44 overflow-auto scroll-thin">
                  {cols.filter((c) => c !== target).map((c) => (
                    <button key={c}
                      onClick={() => toggleFeature(c)}
                      className={`badge ${features.includes(c) ? "badge-up" : ""}`}>
                      {c}
                    </button>
                  ))}
                </div>

                <button className="btn mt-4" disabled={!target || busy} onClick={runSupervised}>
                  <Search size={16}/> {busy ? "Training zoo..." : `Train ${taskType === "classification" ? "5" : "5"} models`}
                </button>
              </div>

              <div className="card">
                <h4 className="text-sm font-semibold mb-2 text-[var(--text-secondary)]">Models in the zoo</h4>
                <ul className="text-sm space-y-1 text-[var(--text-secondary)]">
                  {taskType === "classification" ? (
                    <>
                      <li>· Logistic Regression <span className="text-[var(--text-muted)] text-xs">(linear baseline)</span></li>
                      <li>· Random Forest <span className="text-[var(--text-muted)] text-xs">(ensemble of decision trees)</span></li>
                      <li>· Extra Trees <span className="text-[var(--text-muted)] text-xs">(more randomized splits)</span></li>
                      <li>· Gradient Boosting <span className="text-[var(--text-muted)] text-xs">(boosted trees)</span></li>
                      <li>· XGBoost <span className="text-[var(--text-muted)] text-xs">(optional · install with <code>pip install xgboost</code>)</span></li>
                    </>
                  ) : (
                    <>
                      <li>· Linear Regression <span className="text-[var(--text-muted)] text-xs">(linear baseline)</span></li>
                      <li>· Random Forest Regressor <span className="text-[var(--text-muted)] text-xs">(ensemble)</span></li>
                      <li>· Gradient Boosting Regressor <span className="text-[var(--text-muted)] text-xs">(boosted)</span></li>
                      <li>· ElasticNet <span className="text-[var(--text-muted)] text-xs">(L1 + L2 regularization)</span></li>
                      <li>· XGBoost Regressor <span className="text-[var(--text-muted)] text-xs">(optional · <code>pip install xgboost</code>)</span></li>
                    </>
                  )}
                </ul>
                <div className="text-xs text-[var(--text-muted)] mt-3">
                  Metrics: {taskType === "classification"
                    ? "Accuracy · Precision · Recall · F1 · ROC AUC"
                    : "R² · MAE · RMSE"}
                </div>
              </div>
            </div>
          </Section>

          {result?.error && (
            <div className="card text-red-300 text-sm">{result.error}</div>
          )}

          {result && !result.error && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Best Model</div>
                  <div className="text-xl font-bold text-[var(--text-primary)] mt-2">{result.best_model || "—"}</div>
                </div>
                {taskType === "classification" ? (
                  <>
                    <div className="kpi-card">
                      <div className="text-xs text-[var(--text-muted)] uppercase">Best Accuracy</div>
                      <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">
                        {result.best_accuracy !== null && result.best_accuracy !== undefined
                          ? (result.best_accuracy * 100).toFixed(1) + "%"
                          : "—"}
                      </div>
                    </div>
                    <div className="kpi-card">
                      <div className="text-xs text-[var(--text-muted)] uppercase">Rows Used</div>
                      <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{result.rows_used?.toLocaleString() || "—"}</div>
                    </div>
                    <div className="kpi-card">
                      <div className="text-xs text-[var(--text-muted)] uppercase"># Classes</div>
                      <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{result.n_classes || "—"}</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="kpi-card">
                      <div className="text-xs text-[var(--text-muted)] uppercase">Best R²</div>
                      <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">
                        {result.best_r2 !== null && result.best_r2 !== undefined
                          ? Number(result.best_r2).toFixed(3)
                          : "—"}
                      </div>
                    </div>
                    <div className="kpi-card">
                      <div className="text-xs text-[var(--text-muted)] uppercase">Rows Used</div>
                      <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">{result.rows_used?.toLocaleString() || "—"}</div>
                    </div>
                    <div className="kpi-card">
                      <div className="text-xs text-[var(--text-muted)] uppercase">Models Trained</div>
                      <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">
                        {result.models?.filter((m) => m.trained).length || 0}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <Section
                title={taskType === "classification" ? "Classification Metrics" : "Regression Metrics"}
                subtitle="Side-by-side comparison across the model zoo"
                action={<Trophy size={14} className="text-amber-300" />}
              >
                {taskType === "classification"
                  ? <ClassificationMetrics models={result.models} />
                  : <RegressionMetrics     models={result.models} />}
              </Section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Section
                  title="Model Comparison"
                  subtitle="Higher is better"
                >
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart
                      data={(result.models || [])
                        .filter((m) => m.trained)
                        .map((m) => ({
                          name: m.name,
                          [taskType === "classification" ? "accuracy" : "r2"]:
                            taskType === "classification" ? m.metrics?.accuracy : m.metrics?.r2,
                        }))}
                    >
                      <CartesianGrid stroke="#ffffff10" />
                      <XAxis dataKey="name" stroke="#aab1c5" fontSize={10} angle={-15} textAnchor="end" height={50} />
                      <YAxis stroke="#aab1c5" fontSize={11} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey={taskType === "classification" ? "accuracy" : "r2"} fill="#a855f7" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Section>

                <Section
                  title="Top Features"
                  subtitle={`From ${result.best_model || "best model"}`}
                >
                  <FeatureImportance items={result.feature_importance} />
                </Section>
              </div>
            </>
          )}
        </>
      )}

      {tab === "forecasting" && (
        <>
          <Section
            title="Forecasting Zoo"
            subtitle="Linear Trend · Random Forest · ARIMA · Prophet — compared on the same series"
          >
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="text-xs text-[var(--text-muted)] uppercase">Metric</label>
                <select className="input mt-1 w-36" value={forecastMetric} onChange={(e) => setForecastMetric(e.target.value)}>
                  <option value="revenue">Revenue</option>
                  <option value="quantity">Quantity</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)] uppercase">Horizon (months)</label>
                <select className="input mt-1 w-32" value={forecastPeriods} onChange={(e) => setForecastPeriods(Number(e.target.value))}>
                  {[3, 6, 9, 12].map((n) => <option key={n} value={n}>{n} months</option>)}
                </select>
              </div>
              <button className="btn" disabled={forecastBusy} onClick={runForecast}>
                <RefreshCw size={16} className={forecastBusy ? "animate-spin" : ""} /> Re-run
              </button>
            </div>
          </Section>

          {forecast?.error && <div className="card text-red-300 text-sm">{forecast.error}</div>}

          {forecast && !forecast.error && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Best Model</div>
                  <div className="text-xl font-bold text-[var(--text-primary)] mt-2 flex items-center gap-2">
                    <Trophy size={18} className="text-amber-300" /> {forecast.best_model || "—"}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Best RMSE</div>
                  <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">
                    {forecast.best_rmse !== null && forecast.best_rmse !== undefined
                      ? Number(forecast.best_rmse).toLocaleString(undefined, { maximumFractionDigits: 2 })
                      : "—"}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)] uppercase">Best MAPE</div>
                  <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">
                    {forecast.best_mape !== null && forecast.best_mape !== undefined
                      ? Number(forecast.best_mape).toFixed(2) + "%"
                      : "—"}
                  </div>
                </div>
              </div>

              <Section
                title="Forecast Comparison"
                subtitle="Actual history + each model's fit + forecast horizon"
              >
                {(() => {
                  const hist = forecast.history || [];
                  const fut = forecast.future_periods || [];
                  const merged = [
                    ...hist.map((h) => ({ period: h.period, actual: h.actual })),
                    ...fut.map((p) => ({ period: p })),
                  ];
                  // Per-model series (fitted + forecast)
                  const modelLines = (forecast.models || []).filter((m) => m.trained);
                  const seriesByName = {};
                  modelLines.forEach((m) => {
                    const fit = m.fitted || [];
                    const fc  = m.forecast || [];
                    seriesByName[m.name] = [
                      ...fit.map((v, i) => ({ period: hist[i]?.period, [`${m.name} (fit)`]: v })),
                      ...fc.map((v, i)  => ({ period: fut[i],           [`${m.name} (fc)`]:  v })),
                    ];
                  });
                  // Merge by period
                  const byPeriod = {};
                  merged.forEach((row) => {
                    if (!row.period) return;
                    byPeriod[row.period] = { period: row.period, ...(byPeriod[row.period] || {}) };
                    if (row.actual !== undefined) byPeriod[row.period].actual = row.actual;
                  });
                  Object.values(seriesByName).forEach((arr) => {
                    arr.forEach((p) => {
                      if (!p.period) return;
                      byPeriod[p.period] = { ...(byPeriod[p.period] || { period: p.period }), ...p };
                    });
                  });
                  const chartData = Object.values(byPeriod).sort((a, b) => a.period.localeCompare(b.period));
                  const colors = ["#a855f7", "#22c55e", "#f59e0b", "#06b6d4"];
                  return (
                    <ResponsiveContainer width="100%" height={360}>
                      <ComposedChart data={chartData}>
                        <CartesianGrid stroke="#ffffff10" />
                        <XAxis dataKey="period" stroke="#aab1c5" fontSize={11} />
                        <YAxis stroke="#aab1c5" fontSize={11} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 12, color: "#aab1c5" }} />
                        <ReferenceLine
                          x={hist[hist.length - 1]?.period}
                          stroke="rgba(255,255,255,0.25)"
                          strokeDasharray="3 3"
                          label={{ value: "forecast →", position: "insideTopRight", fill: "#aab1c5", fontSize: 10 }}
                        />
                        <Line type="monotone" dataKey="actual" stroke="#4f6bff" strokeWidth={2.5} dot={{ r: 3 }} name="Actual" />
                        {modelLines.map((m, i) => (
                          <Line
                            key={m.name}
                            type="monotone"
                            dataKey={`${m.name} (fc)`}
                            stroke={colors[i % colors.length]}
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            dot={false}
                            name={`${m.name} (forecast)`}
                          />
                        ))}
                        {modelLines.map((m, i) => (
                          <Line
                            key={`${m.name}-fit`}
                            type="monotone"
                            dataKey={`${m.name} (fit)`}
                            stroke={colors[i % colors.length]}
                            strokeOpacity={0.45}
                            strokeWidth={1}
                            dot={false}
                            name={`${m.name} (fit)`}
                          />
                        ))}
                      </ComposedChart>
                    </ResponsiveContainer>
                  );
                })()}
              </Section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Section title="Forecasting Metrics" subtitle="RMSE and MAPE on the in-sample fit">
                  <ForecastingMetrics models={forecast.models || []} />
                </Section>
                <Section title="Model Leaderboard" subtitle="Lower RMSE wins">
                  <ModelLeaderboard
                    rows={(forecast.models || []).map((m) => ({
                      name: m.name,
                      trained: m.trained,
                      error: m.error,
                      metrics: m.metrics,
                      n_train: (m.fitted || []).length,
                      n_test: (m.forecast || []).length,
                    }))}
                    metricKey="rmse"
                    fmt={(v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  />
                </Section>
              </div>
            </>
          )}
        </>
      )}

      <div className="card text-[var(--text-muted)] text-xs flex items-center gap-2">
        <Sparkles size={14} className="text-purple-300" />
        Models train on the active dataset. Optional dependencies (XGBoost, Prophet, statsmodels for ARIMA) light up additional models automatically when installed.
      </div>
    </div>
  );
}
