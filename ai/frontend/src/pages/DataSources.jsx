import React, { useEffect, useRef, useState } from "react";
import {
  FileUp, ClipboardPaste, Sheet, Database, Globe, Beaker,
  RefreshCw, Trash2, CheckCircle2, AlertCircle, Loader2,
  ChevronDown, ChevronUp, UploadCloud, Link2,
} from "lucide-react";
import { api } from "../api.js";
import Section from "../components/Section.jsx";

const SOURCE_TYPES = [
  {
    id: "file",
    label: "CSV / Excel",
    description: "Upload a spreadsheet from your computer",
    icon: FileUp,
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "paste",
    label: "Paste Data",
    description: "Paste CSV text for quick analysis",
    icon: ClipboardPaste,
    color: "from-emerald-500 to-teal-500",
  },
  {
    id: "sheets",
    label: "Google Sheets",
    description: "Import from a shared Google Sheet",
    icon: Sheet,
    color: "from-green-500 to-emerald-500",
  },
  {
    id: "database",
    label: "SQL Database",
    description: "Connect MySQL, PostgreSQL, or SQLite",
    icon: Database,
    color: "from-violet-500 to-purple-500",
  },
  {
    id: "api",
    label: "REST API",
    description: "Fetch data from any JSON API endpoint",
    icon: Globe,
    color: "from-orange-500 to-amber-500",
  },
  {
    id: "sample",
    label: "Sample Data",
    description: "Load the built-in demo dataset",
    icon: Beaker,
    color: "from-pink-500 to-rose-500",
  },
];

function SourceCard({ source, onClick, isActive }) {
  const Icon = source.icon;
  return (
    <button
      onClick={onClick}
      className={`card text-left w-full transition-all duration-200 hover:scale-[1.02] hover:shadow-lg group ${
        isActive
          ? "ring-2 ring-brand-500/50 border-brand-500/50"
          : "hover:border-[var(--text-muted)]"
      }`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${source.color} mb-3 shadow-md`}>
        <Icon size={20} className="text-white" />
      </div>
      <div className="font-semibold text-[var(--text-primary)] text-sm">{source.label}</div>
      <div className="text-[var(--text-muted)] text-xs mt-1">{source.description}</div>
    </button>
  );
}

function UploadForm({ onConnected }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const dropRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await api.upload(file);
      onConnected(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div
      ref={dropRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className="border-2 border-dashed border-[var(--border-color)] rounded-xl p-8 text-center hover:border-blue-500/60 transition-all"
    >
      <UploadCloud className="mx-auto text-[var(--text-muted)] mb-2" size={32} />
      <p className="text-[var(--text-secondary)] text-sm mb-3">Drag & drop a CSV / Excel file</p>
      <label className="btn cursor-pointer text-sm">
        <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
        {busy ? <><Loader2 size={16} className="animate-spin" /> Uploading...</> : "Choose file"}
      </label>
      {err && <p className="text-red-400 mt-3 text-xs flex items-center gap-1 justify-center"><AlertCircle size={14} /> {err}</p>}
    </div>
  );
}

function PasteForm({ onConnected }) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const handleSubmit = async () => {
    if (!text.trim()) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await api.connectPaste(text, name || "Pasted Data");
      onConnected(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        className="input text-sm"
        placeholder="Dataset name (optional)"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <textarea
        className="input text-sm font-mono min-h-[120px] resize-y"
        placeholder={"date,revenue,product\n2024-01-01,1200,Widget A\n2024-01-02,800,Widget B"}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {err && <p className="text-red-400 text-xs flex items-center gap-1"><AlertCircle size={14} /> {err}</p>}
      <button className="btn text-sm" onClick={handleSubmit} disabled={busy || !text.trim()}>
        {busy ? <><Loader2 size={16} className="animate-spin" /> Parsing...</> : "Parse & Import"}
      </button>
    </div>
  );
}

function SheetsForm({ onConnected }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const handleSubmit = async () => {
    if (!url.trim()) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await api.connectSheets(url);
      onConnected(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link2 size={14} />
        Make sure the sheet is shared as "Anyone with the link"
      </div>
      <input
        className="input text-sm"
        placeholder="https://docs.google.com/spreadsheets/d/.../edit"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      {err && <p className="text-red-400 text-xs flex items-center gap-1"><AlertCircle size={14} /> {err}</p>}
      <button className="btn text-sm" onClick={handleSubmit} disabled={busy || !url.trim()}>
        {busy ? <><Loader2 size={16} className="animate-spin" /> Fetching...</> : "Connect Sheet"}
      </button>
    </div>
  );
}

function DatabaseForm({ onConnected }) {
  const [connStr, setConnStr] = useState("");
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const handleSubmit = async () => {
    if (!connStr.trim() || !query.trim()) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await api.connectDatabase(connStr, query, name || "SQL Database");
      onConnected(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        className="input text-sm"
        placeholder="Connection string (e.g. sqlite:///data.db)"
        value={connStr}
        onChange={(e) => setConnStr(e.target.value)}
      />
      <input
        className="input text-sm"
        placeholder="Dataset name (optional)"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <textarea
        className="input text-sm font-mono min-h-[80px] resize-y"
        placeholder="SELECT * FROM sales WHERE date >= '2024-01-01'"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="text-xs text-[var(--text-muted)]">
        Supports: postgresql://, mysql://, sqlite://, mssql://
      </div>
      {err && <p className="text-red-400 text-xs flex items-center gap-1"><AlertCircle size={14} /> {err}</p>}
      <button className="btn text-sm" onClick={handleSubmit} disabled={busy || !connStr.trim() || !query.trim()}>
        {busy ? <><Loader2 size={16} className="animate-spin" /> Connecting...</> : "Connect & Query"}
      </button>
    </div>
  );
}

function ApiForm({ onConnected }) {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [jsonPath, setJsonPath] = useState("");
  const [authHeader, setAuthHeader] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const handleSubmit = async () => {
    if (!url.trim()) return;
    setErr(null);
    setBusy(true);
    try {
      const headers = {};
      if (authHeader.trim()) {
        headers["Authorization"] = authHeader.trim();
      }
      const r = await api.connectApi(url, {
        name: name || "API Source",
        headers: Object.keys(headers).length ? headers : undefined,
        json_path: jsonPath.trim() || undefined,
      });
      onConnected(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        className="input text-sm"
        placeholder="API endpoint URL"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      <input
        className="input text-sm"
        placeholder="Dataset name (optional)"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="input text-sm"
        placeholder="JSON path to data array (e.g. data.results)"
        value={jsonPath}
        onChange={(e) => setJsonPath(e.target.value)}
      />
      <input
        className="input text-sm"
        placeholder="Authorization header (optional, e.g. Bearer token...)"
        value={authHeader}
        onChange={(e) => setAuthHeader(e.target.value)}
      />
      {err && <p className="text-red-400 text-xs flex items-center gap-1"><AlertCircle size={14} /> {err}</p>}
      <button className="btn text-sm" onClick={handleSubmit} disabled={busy || !url.trim()}>
        {busy ? <><Loader2 size={16} className="animate-spin" /> Fetching...</> : "Connect API"}
      </button>
    </div>
  );
}

function SampleForm({ onConnected }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const handleLoad = async () => {
    setErr(null);
    setBusy(true);
    try {
      const r = await api.loadSample();
      onConnected(r);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--text-muted)]">
        Load a 2,400-row demo dataset with date, revenue, product, customer, category, and region columns.
      </p>
      {err && <p className="text-red-400 text-xs flex items-center gap-1"><AlertCircle size={14} /> {err}</p>}
      <button className="btn text-sm" onClick={handleLoad} disabled={busy}>
        {busy ? <><Loader2 size={16} className="animate-spin" /> Loading...</> : "Load Sample Data"}
      </button>
    </div>
  );
}

const FORMS = {
  file: UploadForm,
  paste: PasteForm,
  sheets: SheetsForm,
  database: DatabaseForm,
  api: ApiForm,
  sample: SampleForm,
};

function DataSourceForm({ type, onConnected, onClose }) {
  const Form = FORMS[type];
  const source = SOURCE_TYPES.find((s) => s.id === type);
  if (!Form || !source) return null;
  const Icon = source.icon;

  return (
    <div className="card border-brand-500/30 bg-brand-500/5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-gradient-to-br ${source.color}`}>
            <Icon size={16} className="text-white" />
          </div>
          <div>
            <div className="font-semibold text-[var(--text-primary)] text-sm">{source.label}</div>
            <div className="text-[var(--text-muted)] text-xs">{source.description}</div>
          </div>
        </div>
        <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-xs">
          Close
        </button>
      </div>
      <Form onConnected={onConnected} />
    </div>
  );
}

function DataPreview({ data }) {
  if (!data) return null;
  return (
    <Section title="Import Summary" subtitle={data.name}>
      <div className="flex items-center gap-2 text-green-400 mb-3 text-sm">
        <CheckCircle2 size={16} />
        Successfully imported {data.rows} rows · {data.columns.length} columns
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <h4 className="font-semibold mb-2 text-[var(--text-secondary)] text-sm">Columns detected</h4>
          <div className="flex flex-wrap gap-1.5">
            {data.columns.map((c) => (
              <span key={c} className="badge text-[10px]">{c}</span>
            ))}
          </div>
        </div>
        <div>
          <h4 className="font-semibold mb-2 text-[var(--text-secondary)] text-sm">Data preview</h4>
          <div className="overflow-auto max-h-48 scroll-thin">
            <table className="data">
              <thead>
                <tr>{data.columns.slice(0, 6).map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {data.summary?.preview?.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {data.columns.slice(0, 6).map((c) => <td key={c}>{row[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Section>
  );
}

function SourceList({ sources, onRefresh, onDelete, onActivate }) {
  if (sources.length === 0) return null;

  const typeIcons = {
    file: FileUp,
    paste: ClipboardPaste,
    sheets: Sheet,
    database: Database,
    api: Globe,
    sample: Beaker,
    unknown: Link2,
  };

  const typeLabels = {
    file: "File",
    paste: "Pasted",
    sheets: "Sheets",
    database: "Database",
    api: "API",
    sample: "Sample",
    unknown: "Unknown",
  };

  return (
    <Section title="Connected Sources" subtitle="Manage your data connections">
      <div className="space-y-2">
        {sources.map((s) => {
          const Icon = typeIcons[s.source_type] || Link2;
          return (
            <div
              key={s.id}
              className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                s.active
                  ? "border-brand-500/50 bg-brand-500/5"
                  : "border-[var(--border-color)] hover:border-[var(--text-muted)]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className="text-[var(--text-muted)] shrink-0" size={18} />
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{s.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {s.rows.toLocaleString()} rows · {s.columns.length} columns
                    <span className="ml-2 badge text-[10px]">{typeLabels[s.source_type] || s.source_type}</span>
                    {s.last_refresh && (
                      <span className="ml-2 opacity-70">
                        {new Date(s.last_refresh).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {s.active ? (
                  <span className="badge text-[10px]">Active</span>
                ) : (
                  <button
                    className="btn-ghost btn text-xs px-2.5 py-1"
                    onClick={() => onActivate(s.id)}
                  >
                    Activate
                  </button>
                )}
                {s.source_type !== "paste" && (
                  <button
                    className="p-1.5 rounded-lg hover:bg-[var(--nav-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                    title="Refresh"
                    onClick={() => onRefresh(s.id)}
                  >
                    <RefreshCw size={14} />
                  </button>
                )}
                <button
                  className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-red-500 transition"
                  title="Delete"
                  onClick={() => onDelete(s.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

export default function DataSources() {
  const [activeForm, setActiveForm] = useState(null);
  const [sources, setSources] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [globalErr, setGlobalErr] = useState(null);

  const refresh = () =>
    api.sources().then((r) => setSources(r.sources)).catch(() => {});

  useEffect(() => { refresh(); }, []);

  const handleConnected = (result) => {
    setLastResult(result);
    setActiveForm(null);
    setGlobalErr(null);
    refresh();
  };

  const handleRefresh = async (id) => {
    try {
      await api.refreshSource(id);
      refresh();
    } catch (e) {
      setGlobalErr(e.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteSource(id);
      refresh();
    } catch (e) {
      setGlobalErr(e.message);
    }
  };

  const handleActivate = async (id) => {
    try {
      await api.activate(id);
      refresh();
    } catch (e) {
      setGlobalErr(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl sm:text-2xl font-bold gradient-text">Data Sources</h1>
        <p className="text-[var(--text-muted)] text-sm">
          Choose how you want to provide data for analysis
        </p>
      </header>

      {globalErr && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-300 text-sm">
          <AlertCircle size={16} className="shrink-0" />
          {globalErr}
          <button onClick={() => setGlobalErr(null)} className="ml-auto text-xs opacity-70 hover:opacity-100">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {SOURCE_TYPES.map((s) => (
          <SourceCard
            key={s.id}
            source={s}
            isActive={activeForm === s.id}
            onClick={() => setActiveForm(activeForm === s.id ? null : s.id)}
          />
        ))}
      </div>

      {activeForm && (
        <DataSourceForm
          key={activeForm}
          type={activeForm}
          onConnected={handleConnected}
          onClose={() => setActiveForm(null)}
        />
      )}

      <DataPreview data={lastResult} />

      <SourceList
        sources={sources}
        onRefresh={handleRefresh}
        onDelete={handleDelete}
        onActivate={handleActivate}
      />
    </div>
  );
}
