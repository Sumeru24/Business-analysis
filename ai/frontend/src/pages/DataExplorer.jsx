import React, { useState } from "react";
import { Search, Table2, Loader2, AlertCircle, ArrowRight, Sparkles } from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";

const SUGGESTIONS = [
  "Show top 5 products by revenue",
  "Total revenue",
  "How many customers",
  "Revenue by category",
  "Revenue by region",
  "Average order value",
  "Orders by month",
  "Show all data",
  "Show columns",
  "Summary",
];

export default function DataExplorer() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const ask = async (q) => {
    const query = (q ?? question).trim();
    if (!query || busy) return;
    setErr(null);
    setBusy(true);
    setResult(null);
    try {
      const r = await api.explore(query);
      setResult(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl sm:text-2xl font-bold gradient-text">Data Explorer</h1>
        <p className="text-[var(--text-muted)] text-sm">
          Ask questions about your data in plain English — no SQL or code needed
        </p>
      </header>

      <Section title="Ask a question" subtitle="Type naturally and get instant results">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              className="input pl-10"
              placeholder="e.g. Show top 5 products by revenue, or How many customers do I have?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && ask()}
            />
          </div>
          <button className="btn" disabled={busy || !question.trim()} onClick={() => ask()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Ask
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => { setQuestion(s); ask(s); }}
              className="badge cursor-pointer hover:scale-105 transition text-[11px]"
            >
              {s}
            </button>
          ))}
        </div>
      </Section>

      {err && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-300 text-sm">
          <AlertCircle size={16} className="shrink-0" /> {err}
        </div>
      )}

      {result && (
        <Section
          title="Results"
          subtitle={result.explanation}
          action={
            result.total_rows ? (
              <span className="badge text-[10px]">{result.total_rows} rows</span>
            ) : null
          }
        >
          {result.columns && result.columns.length > 0 && !result.preview?.[0]?.metric && (
            <div className="mb-3">
              <div className="flex flex-wrap gap-1.5">
                {result.columns.map((c) => (
                  <span key={c} className="badge text-[10px]">{c}</span>
                ))}
              </div>
            </div>
          )}

          {result.preview && result.preview.length > 0 ? (
            <div className="overflow-auto max-h-96 scroll-thin">
              <table className="data">
                <thead>
                  <tr>
                    {result.columns?.map((c) => (
                      <th key={c}>{c}</th>
                    )) || Object.keys(result.preview[0] || {}).map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.preview.map((row, i) => (
                    <tr key={i}>
                      {(result.columns?.length ? result.columns : Object.keys(row)).map((c) => (
                        <td key={c} className="text-[var(--text-secondary)]">
                          {typeof row[c] === "number"
                            ? row[c].toLocaleString(undefined, { maximumFractionDigits: 2 })
                            : String(row[c] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : result.summary ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)]">Rows</div>
                  <div className="text-lg font-bold">{result.summary.rows?.toLocaleString()}</div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)]">Columns</div>
                  <div className="text-lg font-bold">{result.summary.columns}</div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)]">Missing Values</div>
                  <div className="text-lg font-bold">{result.summary.missing_values?.toLocaleString()}</div>
                </div>
                <div className="kpi-card">
                  <div className="text-xs text-[var(--text-muted)]">Duplicates</div>
                  <div className="text-lg font-bold">{result.summary.duplicates?.toLocaleString()}</div>
                </div>
              </div>
              {result.summary.preview && (
                <div className="overflow-auto max-h-64 scroll-thin">
                  <table className="data">
                    <thead>
                      <tr>{Object.keys(result.summary.preview[0] || {}).map((k) => <th key={k}>{k}</th>)}</tr>
                    </thead>
                    <tbody>
                      {result.summary.preview.map((row, i) => (
                        <tr key={i}>{Object.values(row).map((v, j) => <td key={j}>{String(v ?? "")}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </Section>
      )}

      {!result && !err && !busy && (
        <div className="card text-center py-12">
          <Search size={40} className="mx-auto text-[var(--text-muted)] mb-3 opacity-40" />
          <p className="text-[var(--text-secondary)] text-sm">Ask a question to explore your data</p>
          <p className="text-[var(--text-muted)] text-xs mt-1">Try "Show top 5 products by revenue" or "How many customers"</p>
        </div>
      )}
    </div>
  );
}
