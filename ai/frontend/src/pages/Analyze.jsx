import React, { useEffect, useState } from "react";
import { AlertTriangle, Database, Search, Brain, Trophy } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";
import Loader from "../components/Loader.jsx";

export default function Analyze() {
  const [data, setData] = useState(null);
  const [err, setErr]   = useState(null);
  const [target, setTarget]     = useState("");
  const [features, setFeatures] = useState([]);
  const [taskType, setTaskType] = useState("classification");
  const [pred, setPred]   = useState(null);
  const [predBusy, setPredBusy] = useState(false);

  useEffect(() => {
    api.analyze().then(setData).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="card text-red-300">Error: {err}</div>;
  if (!data) return <Loader label="Analyzing dataset..." />;

  const cols = Object.keys(data.summary.column_types || {});
  const numericCols = Object.keys(data.summary.numeric_summary || {});

  const runPredict = async () => {
    if (!target) return;
    setPredBusy(true); setPred(null);
    try {
      const fn = taskType === "classification" ? api.trainClassifier : api.trainRegressor;
      const r = await fn({ target, features });
      setPred(r);
    } catch (e) { setPred({ error: e.message }); }
    finally { setPredBusy(false); }
  };

  const toggleFeature = (c) =>
    setFeatures((f) => f.includes(c) ? f.filter((x) => x !== c) : [...f, c]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl sm:text-2xl font-bold gradient-text">Data Analysis</h1>
        <p className="text-[var(--text-muted)] text-sm">Dataset: {data.dataset}</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Rows</div>
          <div className="text-2xl sm:text-3xl font-bold mt-2">{data.summary.rows.toLocaleString()}</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Columns</div>
          <div className="text-2xl sm:text-3xl font-bold mt-2">{data.summary.columns}</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Missing values</div>
          <div className="text-2xl sm:text-3xl font-bold mt-2">{data.summary.missing_values}</div>
        </div>
        <div className="kpi-card">
          <div className="text-xs text-[var(--text-muted)] uppercase">Duplicates</div>
          <div className="text-2xl sm:text-3xl font-bold mt-2">{data.summary.duplicates}</div>
        </div>
      </div>

      <Section title="Numeric Summary" subtitle="Descriptive statistics per numeric column">
        <div className="overflow-auto scroll-thin">
          <table className="data">
            <thead>
              <tr>
                <th>Column</th><th>Count</th><th>Mean</th><th>Std</th><th>Min</th><th>25%</th><th>50%</th><th>75%</th><th>Max</th>
              </tr>
            </thead>
            <tbody>
              {numericCols.map((c) => {
                const s = data.summary.numeric_summary[c];
                return (
                  <tr key={c}>
                    <td className="font-medium">{c}</td>
                    {["count","mean","std","min","25%","50%","75%","max"].map((k) => (
                      <td key={k}>{s?.[k]?.toLocaleString?.(undefined,{maximumFractionDigits:2}) ?? "—"}</td>
                    ))}
                  </tr>
                );
              })}
              {numericCols.length === 0 && (
                <tr><td colSpan={9} className="text-[var(--text-muted)]">No numeric columns detected.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Anomaly Detection"
        subtitle="Isolation Forest highlights unusual rows"
        action={<span className="badge">{data.anomalies.count} flagged</span>}
      >
        {data.anomalies.rows.length === 0 ? (
          <p className="text-[var(--text-muted)] text-sm">No anomalies detected.</p>
        ) : (
          <div className="overflow-auto max-h-80 scroll-thin">
            <table className="data">
              <thead>
                <tr>
                  <th><AlertTriangle size={12} className="inline" /> Score</th>
                  {cols.slice(0, 6).map((c) => <th key={c}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.anomalies.rows.map((row, i) => (
                  <tr key={i}>
                    <td className="text-amber-300">{row._anomaly_score}</td>
                    {cols.slice(0, 6).map((c) => <td key={c}>{row[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="ML Prediction"
        subtitle="Quick training: trains the full classification or regression model zoo in one click"
        action={
          <a href="/models" className="text-xs dark:text-brand-100 text-brand-600 hover:underline">
            Open full Models page →
          </a>
        }
      >
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <div className="flex gap-2 mb-3">
              <button
                onClick={() => { setTaskType("classification"); setPred(null); }}
                className={`px-3 py-1.5 rounded-lg border text-xs ${
                  taskType === "classification"
                    ? "bg-brand-500/25 border-brand-500/50 text-white"
                    : "border-[var(--border-color)] text-[var(--text-muted)]"
                }`}
              >
                Classification
              </button>
              <button
                onClick={() => { setTaskType("regression"); setPred(null); }}
                className={`px-3 py-1.5 rounded-lg border text-xs ${
                  taskType === "regression"
                    ? "bg-brand-500/25 border-brand-500/50 text-white"
                    : "border-[var(--border-color)] text-[var(--text-muted)]"
                }`}
              >
                Regression
              </button>
            </div>

            <label className="text-xs text-[var(--text-muted)] uppercase">Target column</label>
            <select className="input mt-1" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">— select —</option>
              {cols.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <label className="text-xs text-[var(--text-muted)] uppercase mt-4 block">Feature columns (optional)</label>
            <div className="flex flex-wrap gap-2 mt-2 max-h-40 overflow-auto scroll-thin">
              {cols.filter((c) => c !== target).map((c) => (
                <button key={c}
                  onClick={() => toggleFeature(c)}
                  className={`badge ${features.includes(c) ? "badge-up" : ""}`}>
                  {c}
                </button>
              ))}
            </div>

            <button className="btn mt-4" disabled={!target || predBusy} onClick={runPredict}>
              <Search size={16}/> {predBusy ? "Training zoo..." : `Train ${taskType === "classification" ? "Classification" : "Regression"} zoo`}
            </button>
          </div>

          <div className="card">
            {!pred && <p className="text-[var(--text-muted)] text-sm">Results will appear here.</p>}
            {pred?.error && <p className="text-red-300 text-sm">{pred.error}</p>}
            {pred && !pred.error && (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <Trophy size={16} className="text-amber-300" />
                  <div className="text-sm text-[var(--text-secondary)]">Best: <span className="text-[var(--text-primary)] font-semibold">{pred.best_model || "—"}</span></div>
                </div>
                {taskType === "classification" ? (
                  <div className="text-3xl font-bold gradient-text my-2">
                    {pred.best_accuracy !== null && pred.best_accuracy !== undefined
                      ? (pred.best_accuracy * 100).toFixed(1) + "% accuracy"
                      : "—"}
                  </div>
                ) : (
                  <div className="text-3xl font-bold gradient-text my-2">
                    {pred.best_r2 !== null && pred.best_r2 !== undefined
                      ? `R² = ${Number(pred.best_r2).toFixed(3)}`
                      : "—"}
                  </div>
                )}
                <div className="text-xs text-[var(--text-muted)] mb-2">
                  {pred.rows_used} rows · {pred.features?.length || 0} features
                  {pred.has_xgboost ? " · XGBoost included" : ""}
                </div>

                <h4 className="text-sm font-semibold mb-2 mt-3">All models</h4>
                <div className="overflow-auto scroll-thin max-h-44">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th className="text-right">
                          {taskType === "classification" ? "Accuracy" : "R²"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(pred.models || []).filter((m) => m.trained).map((m) => (
                        <tr key={m.name}>
                          <td className="text-[var(--text-secondary)]">{m.name}</td>
                          <td className="text-right font-mono text-xs text-[var(--text-secondary)]">
                            {taskType === "classification"
                              ? (m.metrics?.accuracy !== null && m.metrics?.accuracy !== undefined
                                  ? (m.metrics.accuracy * 100).toFixed(1) + "%"
                                  : "—")
                              : (m.metrics?.r2 !== null && m.metrics?.r2 !== undefined
                                  ? Number(m.metrics.r2).toFixed(3)
                                  : "—")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {pred.feature_importance?.length > 0 && (
                  <>
                    <h4 className="text-sm font-semibold mb-2 mt-3">Top features</h4>
                    <ul className="space-y-1 text-sm">
                      {pred.feature_importance.slice(0, 6).map((f) => (
                        <li key={f.feature} className="flex items-center gap-2">
                          <Database size={12} className="text-[var(--text-muted)]" />
                          <span className="flex-1">{f.feature}</span>
                          <span className="dark:text-brand-100 text-brand-600">{(f.importance * 100).toFixed(1)}%</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </Section>
    </div>
  );
}
